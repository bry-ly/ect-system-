"use server";

import { z } from "zod";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db/client";
import { requireFaculty } from "@/lib/guards";
import { randomId } from "@/lib/id";
import { effectiveStatus } from "@/lib/session-status";
import { createSessionSchema } from "./schema";
import type { AttendanceStatus } from "@/db/schema/attendance";

export type SessionListItem = {
  id: string;
  title: string;
  courseCode: string | null;
  courseName: string | null;
  sectionName: string | null;
  startsAt: Date;
  endsAt: Date;
  manualOpenedAt: Date | null;
  manualClosedAt: Date | null;
  effectiveStatus: AttendanceStatus;
  submissionCount: number;
};

export type SessionDetail = SessionListItem & {
  token: string;
  courseId: string | null;
  sectionId: string | null;
};

export type ActionResult<T = undefined> =
  | (T extends undefined ? { ok: true } : { ok: true; data: T })
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export async function listSessions(): Promise<SessionListItem[]> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      id: schema.attendanceSession.id,
      title: schema.attendanceSession.title,
      courseCode: schema.course.code,
      courseName: schema.course.name,
      sectionName: schema.section.name,
      startsAt: schema.attendanceSession.startsAt,
      endsAt: schema.attendanceSession.endsAt,
      manualOpenedAt: schema.attendanceSession.manualOpenedAt,
      manualClosedAt: schema.attendanceSession.manualClosedAt,
    })
    .from(schema.attendanceSession)
    .leftJoin(
      schema.course,
      eq(schema.course.id, schema.attendanceSession.courseId)
    )
    .leftJoin(
      schema.section,
      eq(schema.section.id, schema.attendanceSession.sectionId)
    )
    .where(eq(schema.attendanceSession.facultyId, me.id))
    .orderBy(desc(schema.attendanceSession.startsAt));

  const now = new Date();
  // Batch-count submissions per session to avoid N+1.
  const ids = rows.map((r) => r.id);
  const counts = new Map<string, number>();
  if (ids.length > 0) {
    const countRows = await db()
      .select({
        sessionId: schema.attendanceSubmission.sessionId,
      })
      .from(schema.attendanceSubmission)
      .where(inArray(schema.attendanceSubmission.sessionId, ids));
    for (const r of countRows) {
      counts.set(r.sessionId, (counts.get(r.sessionId) ?? 0) + 1);
    }
  }

  return rows.map((r) => ({
    ...r,
    submissionCount: counts.get(r.id) ?? 0,
    effectiveStatus: effectiveStatus(
      {
        startsAt: r.startsAt,
        endsAt: r.endsAt,
        manualOpenedAt: r.manualOpenedAt,
        manualClosedAt: r.manualClosedAt,
      },
      now
    ),
  }));
}

export type SectionOption = {
  sectionId: string;
  sectionName: string;
  courseId: string;
  courseCode: string;
  courseName: string;
};

export async function listSectionsForFaculty(): Promise<SectionOption[]> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      sectionId: schema.section.id,
      sectionName: schema.section.name,
      courseId: schema.course.id,
      courseCode: schema.course.code,
      courseName: schema.course.name,
    })
    .from(schema.section)
    .innerJoin(schema.course, eq(schema.course.id, schema.section.courseId))
    .where(eq(schema.course.ownerFacultyId, me.id))
    .orderBy(asc(schema.course.code), asc(schema.section.name));
  return rows;
}

export async function createAttendanceSession(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const me = await requireFaculty();
  const parsed = createSessionSchema.safeParse({
    sectionId: formData.get("sectionId"),
    title: formData.get("title"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  let courseId: string | null = null;
  let sectionId: string | null = null;

  if (parsed.data.sectionId) {
    // Verify the faculty owns the section's parent course.
    const owned = await db()
      .select({
        sectionId: schema.section.id,
        courseId: schema.course.id,
      })
      .from(schema.section)
      .innerJoin(schema.course, eq(schema.course.id, schema.section.courseId))
      .where(
        and(
          eq(schema.section.id, parsed.data.sectionId),
          eq(schema.course.ownerFacultyId, me.id)
        )
      )
      .limit(1);
    if (owned.length === 0) {
      return { ok: false, error: "Section not found." };
    }
    courseId = owned[0].courseId;
    sectionId = owned[0].sectionId;
  }

  const id = randomId();
  const token = randomId();
  await db().insert(schema.attendanceSession).values({
    id,
    facultyId: me.id,
    courseId,
    sectionId,
    title: parsed.data.title,
    token,
    startsAt: parseAsManila(parsed.data.startsAt),
    endsAt: parseAsManila(parsed.data.endsAt),
    status: "scheduled",
  });

  revalidatePath("/admin/sessions");
  return { ok: true, data: { id } };
}

export async function openSessionNow(
  sessionId: string
): Promise<ActionResult> {
  const me = await requireFaculty();
  const updated = await db()
    .update(schema.attendanceSession)
    .set({
      manualOpenedAt: new Date(),
      // Clear a previous manual-close so "Open Now" after "Close Now" works.
      manualClosedAt: null,
      status: "open",
    })
    .where(
      and(
        eq(schema.attendanceSession.id, sessionId),
        eq(schema.attendanceSession.facultyId, me.id)
      )
    )
    .returning({ id: schema.attendanceSession.id });
  if (updated.length === 0) return { ok: false, error: "Session not found." };
  revalidatePath("/admin/sessions");
  revalidatePath(`/admin/sessions/${sessionId}`);
  return { ok: true };
}

export async function closeSessionNow(
  sessionId: string
): Promise<ActionResult> {
  const me = await requireFaculty();
  const updated = await db()
    .update(schema.attendanceSession)
    .set({ manualClosedAt: new Date(), status: "closed" })
    .where(
      and(
        eq(schema.attendanceSession.id, sessionId),
        eq(schema.attendanceSession.facultyId, me.id)
      )
    )
    .returning({ id: schema.attendanceSession.id });
  if (updated.length === 0) return { ok: false, error: "Session not found." };
  revalidatePath("/admin/sessions");
  revalidatePath(`/admin/sessions/${sessionId}`);
  return { ok: true };
}

/**
 * Extend the session end time by a given number of minutes.
 * Also clears manualClosedAt if the session was previously closed,
 * effectively re-opening it.
 */
export async function extendSession(
  sessionId: string,
  minutes: number
): Promise<ActionResult> {
  const me = await requireFaculty();
  const rows = await db()
    .select({ endsAt: schema.attendanceSession.endsAt })
    .from(schema.attendanceSession)
    .where(
      and(
        eq(schema.attendanceSession.id, sessionId),
        eq(schema.attendanceSession.facultyId, me.id)
      )
    )
    .limit(1);
  if (rows.length === 0) return { ok: false, error: "Session not found." };

  const currentEnd = rows[0].endsAt;
  const now = new Date();
  // Extend from whichever is later: current end time or now
  const base = currentEnd > now ? currentEnd : now;
  const newEnd = new Date(base.getTime() + minutes * 60_000);

  await db()
    .update(schema.attendanceSession)
    .set({
      endsAt: newEnd,
      manualClosedAt: null, // re-open if it was closed
      status: "open",
    })
    .where(
      and(
        eq(schema.attendanceSession.id, sessionId),
        eq(schema.attendanceSession.facultyId, me.id)
      )
    );

  revalidatePath("/admin/sessions");
  revalidatePath(`/admin/sessions/${sessionId}`);
  return { ok: true };
}

export async function getSessionDetail(
  sessionId: string
): Promise<SessionDetail | null> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      id: schema.attendanceSession.id,
      title: schema.attendanceSession.title,
      token: schema.attendanceSession.token,
      courseId: schema.attendanceSession.courseId,
      sectionId: schema.attendanceSession.sectionId,
      courseCode: schema.course.code,
      courseName: schema.course.name,
      sectionName: schema.section.name,
      startsAt: schema.attendanceSession.startsAt,
      endsAt: schema.attendanceSession.endsAt,
      manualOpenedAt: schema.attendanceSession.manualOpenedAt,
      manualClosedAt: schema.attendanceSession.manualClosedAt,
    })
    .from(schema.attendanceSession)
    .leftJoin(
      schema.course,
      eq(schema.course.id, schema.attendanceSession.courseId)
    )
    .leftJoin(
      schema.section,
      eq(schema.section.id, schema.attendanceSession.sectionId)
    )
    .where(
      and(
        eq(schema.attendanceSession.id, sessionId),
        eq(schema.attendanceSession.facultyId, me.id)
      )
    )
    .limit(1);
  if (rows.length === 0) return null;
  const r = rows[0];
  const now = new Date();
  const submissions = await db()
    .select({ id: schema.attendanceSubmission.id })
    .from(schema.attendanceSubmission)
    .where(eq(schema.attendanceSubmission.sessionId, sessionId));
  return {
    ...r,
    submissionCount: submissions.length,
    effectiveStatus: effectiveStatus(
      {
        startsAt: r.startsAt,
        endsAt: r.endsAt,
        manualOpenedAt: r.manualOpenedAt,
        manualClosedAt: r.manualClosedAt,
      },
      now
    ),
  };
}


/**
 * Parse a datetime-local string (no timezone) as Asia/Manila (UTC+8).
 * On Vercel the server runs in UTC, so we must explicitly attach the offset.
 */
function parseAsManila(dateStr: string): Date {
  // datetime-local gives "2026-05-11T18:00", append +08:00
  if (!dateStr.includes("+") && !dateStr.includes("Z") && !dateStr.match(/\d{2}:\d{2}:\d{2}/)) {
    return new Date(dateStr + ":00+08:00");
  }
  if (!dateStr.includes("+") && !dateStr.includes("Z")) {
    return new Date(dateStr + "+08:00");
  }
  return new Date(dateStr);
}
