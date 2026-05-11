import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db/client";
import { requireFaculty } from "@/lib/guards";
import { csvRow } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";

/**
 * GET /api/sessions/:id/export
 *
 * Downloads a session's attendance as a UTF-8 CSV. Faculty-only.
 * The filename includes the course code + section + date for convenience.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = [
  "studentNumber",
  "fullName",
  "email",
  "section",
  "course",
  "submittedAt",
  "verified",
  "lat",
  "lng",
  "accuracyMeters",
  "address",
] as const;

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await ctx.params;
  let me;
  try {
    me = await requireFaculty();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const sessRows = await db()
    .select({
      id: schema.attendanceSession.id,
      title: schema.attendanceSession.title,
      courseCode: schema.course.code,
      sectionName: schema.section.name,
      sectionId: schema.attendanceSession.sectionId,
    })
    .from(schema.attendanceSession)
    .innerJoin(
      schema.course,
      eq(schema.course.id, schema.attendanceSession.courseId)
    )
    .innerJoin(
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
  if (sessRows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Session not found" },
      { status: 404 }
    );
  }
  const sess = sessRows[0];

  // LEFT JOIN roster to pull emails when available — students who submitted
  // anonymously (no roster match) will have an empty email column.
  const rows = await db()
    .select({
      studentNumber: schema.attendanceSubmission.studentNumber,
      fullName: schema.attendanceSubmission.fullName,
      email: schema.rosterEntry.email,
      section: schema.attendanceSubmission.section,
      course: schema.attendanceSubmission.course,
      submittedAt: schema.attendanceSubmission.submittedAt,
      verified: schema.attendanceSubmission.verified,
      lat: schema.attendanceSubmission.lat,
      lng: schema.attendanceSubmission.lng,
      accuracyMeters: schema.attendanceSubmission.accuracyMeters,
      address: schema.attendanceSubmission.address,
    })
    .from(schema.attendanceSubmission)
    .leftJoin(
      schema.rosterEntry,
      eq(schema.rosterEntry.id, schema.attendanceSubmission.rosterEntryId)
    )
    .where(eq(schema.attendanceSubmission.sessionId, sessionId))
    .orderBy(asc(schema.attendanceSubmission.submittedAt));

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(csvRow(HEADERS) + "\n"));
      for (const r of rows) {
        controller.enqueue(
          encoder.encode(
            csvRow([
              r.studentNumber,
              r.fullName,
              r.email ?? "",
              r.section,
              r.course,
              r.submittedAt.toISOString(),
              r.verified ? "true" : "false",
              r.lat,
              r.lng,
              r.accuracyMeters ?? "",
              r.address ?? "",
            ]) + "\n"
          )
        );
      }
      controller.close();
    },
  });

  // Sanitize filename: replace characters that are illegal/awkward in a
  // downloaded filename with a dash.
  const safe = (s: string) => s.replace(/[^A-Za-z0-9_.-]+/g, "-").slice(0, 80);
  const dateLabel = formatDateTime(new Date(), { dateOnly: true }).replace(
    /[^A-Za-z0-9]+/g,
    "-"
  );
  const filename = `${safe(sess.courseCode)}_${safe(sess.sectionName)}_${dateLabel}.csv`;

  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
