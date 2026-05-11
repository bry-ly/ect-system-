import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { headers as nextHeaders } from "next/headers";
import { db, schema } from "@/db/client";
import { auth } from "@/lib/auth";
import { randomId } from "@/lib/id";
import { effectiveStatus } from "@/lib/session-status";
import { reverseGeocode } from "@/lib/geocode";
import {
  emitSubmission,
  emitUpdate,
  type SubmissionEvent,
} from "@/lib/attendance-bus";
import { attendanceBodySchema } from "./schema";
import aj, { detectBot, fixedWindow } from "@/lib/arcjet";

const arcjet = aj
  .withRule(detectBot({ mode: "LIVE", allow: [] }))
  .withRule(fixedWindow({ mode: "LIVE", max: 10, window: "60s" }));

/**
 * Student attendance submission.
 *
 * Contract:
 *   - 200 on success: { ok: true, id, verified }
 *   - 400 on malformed input
 *   - 404 if token doesn't match a session
 *   - 409 if this studentNumber already submitted for this session
 *   - 410 if the session is not currently open (scheduled or closed)
 *
 * Behaviour:
 *   - If the request carries a valid better-auth session cookie AND the
 *     user's email is on the section's roster → verified=true and
 *     rosterEntryId+userId are linked. If no roster match → verified=false
 *     but userId is still linked.
 *   - Unauthenticated submissions → verified=false, both FKs null.
 *
 * Reverse-geocoding (Task 9) and SSE broadcast (Task 10) are layered on
 * in later tasks.
 */
export async function POST(request: Request) {
  const decision = await arcjet.protect(request);
  if (decision.isDenied()) {
    if (decision.reason.isRateLimit()) {
      return NextResponse.json(
        { ok: false, error: "Too many requests" },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { ok: false, error: "Forbidden" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = attendanceBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid input",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }
  const input = parsed.data;

  const sessions = await db()
    .select({
      id: schema.attendanceSession.id,
      courseId: schema.attendanceSession.courseId,
      sectionId: schema.attendanceSession.sectionId,
      startsAt: schema.attendanceSession.startsAt,
      endsAt: schema.attendanceSession.endsAt,
      manualOpenedAt: schema.attendanceSession.manualOpenedAt,
      manualClosedAt: schema.attendanceSession.manualClosedAt,
    })
    .from(schema.attendanceSession)
    .where(eq(schema.attendanceSession.token, input.token))
    .limit(1);
  if (sessions.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Session not found" },
      { status: 404 }
    );
  }
  const sess = sessions[0];
  const status = effectiveStatus(sess);
  if (status !== "open") {
    return NextResponse.json(
      {
        ok: false,
        error:
          status === "scheduled"
            ? "Session has not started yet"
            : "Session is closed",
      },
      { status: 410 }
    );
  }

  // Optional sign-in + roster match.
  let userId: string | null = null;
  let rosterEntryId: string | null = null;
  let verified = false;
  try {
    const hdrs = await nextHeaders();
    const sessionUser = (await auth.api.getSession({ headers: hdrs }))?.user;
    if (sessionUser?.email) {
      userId = sessionUser.id;
      if (sess.sectionId) {
        const match = await db()
          .select({ id: schema.rosterEntry.id })
          .from(schema.rosterEntry)
          .where(
            and(
              eq(schema.rosterEntry.sectionId, sess.sectionId),
              eq(schema.rosterEntry.email, sessionUser.email.toLowerCase())
            )
          )
          .limit(1);
        if (match.length > 0) {
          rosterEntryId = match[0].id;
          verified = true;
        }
      }
    }
  } catch {
    // Auth failures shouldn't block anonymous submission.
  }

  const submittedAt = new Date();
  const submissionId = randomId();
  try {
    await db().insert(schema.attendanceSubmission).values({
      id: submissionId,
      sessionId: sess.id,
      studentNumber: input.studentNumber,
      fullName: input.fullName,
      section: input.section,
      course: input.course,
      lat: input.lat,
      lng: input.lng,
      accuracyMeters: input.accuracyMeters ?? null,
      address: null,
      verified,
      userId,
      rosterEntryId,
      submittedAt,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "This student number has already been recorded for this session.",
        },
        { status: 409 }
      );
    }
    throw err;
  }

  // Broadcast the new submission so any faculty listening via SSE sees it
  // immediately, before the reverse-geocode finishes.
  const baseEvent: SubmissionEvent = {
    id: submissionId,
    sessionId: sess.id,
    studentNumber: input.studentNumber,
    fullName: input.fullName,
    section: input.section,
    course: input.course,
    lat: input.lat,
    lng: input.lng,
    accuracyMeters: input.accuracyMeters ?? null,
    address: null,
    verified,
    submittedAt: submittedAt.toISOString(),
  };
  emitSubmission(baseEvent);

  // Fire-and-forget reverse-geocode: we respond to the student immediately,
  // and update `address` in the background. If it fails we simply leave
  // address=null.
  void (async () => {
    try {
      const address = await reverseGeocode(input.lat, input.lng);
      if (address) {
        await db()
          .update(schema.attendanceSubmission)
          .set({ address })
          .where(eq(schema.attendanceSubmission.id, submissionId));
        emitUpdate({ ...baseEvent, address });
      }
    } catch {
      // Intentionally swallowed — background enrichment is best-effort.
    }
  })();

  // TODO(task 10): emit SSE event on module-level bus.

  return NextResponse.json({ ok: true, id: submissionId, verified });
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}
