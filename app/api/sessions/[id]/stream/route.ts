import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db/client";
import { requireFaculty } from "@/lib/guards";
import {
  getSessionBus,
  type SubmissionEvent,
} from "@/lib/attendance-bus";

/**
 * GET /api/sessions/:id/stream
 *
 * Server-Sent Events endpoint. Faculty-only. Emits:
 *   - event: snapshot   (once, on connect) with all current submissions
 *   - event: submission (each time a new submission is inserted)
 *   - event: update     (when address/verified updates land after insert)
 *
 * The stream lives until the client closes the connection
 * (request.signal.aborted). We also send a `: ping\n\n` heartbeat comment
 * every 25 s to keep reverse proxies from killing the connection.
 *
 * Requires Node.js runtime (Edge cannot hold long-lived streams on all
 * platforms, and we're using Node EventEmitter).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await ctx.params;

  // Faculty-only + ownership check in a single query.
  let me;
  try {
    me = await requireFaculty();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const owned = await db()
    .select({ id: schema.attendanceSession.id })
    .from(schema.attendanceSession)
    .where(
      and(
        eq(schema.attendanceSession.id, sessionId),
        eq(schema.attendanceSession.facultyId, me.id)
      )
    )
    .limit(1);
  if (owned.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Session not found" },
      { status: 404 }
    );
  }

  const bus = getSessionBus(sessionId);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const write = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Controller is closed — swallow.
        }
      };
      const send = (event: string, data: unknown) => {
        write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      // Initial snapshot from the DB.
      const rows = await db()
        .select({
          id: schema.attendanceSubmission.id,
          sessionId: schema.attendanceSubmission.sessionId,
          studentNumber: schema.attendanceSubmission.studentNumber,
          fullName: schema.attendanceSubmission.fullName,
          section: schema.attendanceSubmission.section,
          course: schema.attendanceSubmission.course,
          lat: schema.attendanceSubmission.lat,
          lng: schema.attendanceSubmission.lng,
          accuracyMeters: schema.attendanceSubmission.accuracyMeters,
          address: schema.attendanceSubmission.address,
          verified: schema.attendanceSubmission.verified,
          submittedAt: schema.attendanceSubmission.submittedAt,
        })
        .from(schema.attendanceSubmission)
        .where(eq(schema.attendanceSubmission.sessionId, sessionId))
        .orderBy(asc(schema.attendanceSubmission.submittedAt));
      const snapshot: SubmissionEvent[] = rows.map((r) => ({
        ...r,
        submittedAt: r.submittedAt.toISOString(),
      }));
      send("snapshot", snapshot);

      const onSubmission = (ev: SubmissionEvent) => send("submission", ev);
      const onUpdate = (ev: SubmissionEvent) => send("update", ev);
      bus.on("submission", onSubmission);
      bus.on("update", onUpdate);

      const heartbeat = setInterval(() => write(": ping\n\n"), 25_000);

      const abort = () => {
        clearInterval(heartbeat);
        bus.off("submission", onSubmission);
        bus.off("update", onUpdate);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      request.signal.addEventListener("abort", abort, { once: true });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
