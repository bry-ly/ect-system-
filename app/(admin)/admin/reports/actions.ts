"use server";

import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { requireFaculty } from "@/lib/guards";
import {
  buildReport,
  type Report,
  type ReportSession,
  type ReportStudentRow,
  type ReportSubmissionRow,
} from "./aggregate";

export type ReportCourseOption = {
  courseId: string;
  courseCode: string;
  courseName: string;
};

export async function listFacultyCoursesForReports(): Promise<
  ReportCourseOption[]
> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      courseId: schema.course.id,
      courseCode: schema.course.code,
      courseName: schema.course.name,
    })
    .from(schema.course)
    .where(eq(schema.course.ownerFacultyId, me.id))
    .orderBy(asc(schema.course.code));
  return rows;
}

/**
 * Build the attendance report for a given course.
 * Returns `null` if the course doesn't exist or isn't owned by the caller.
 */
export async function getCourseReport(
  courseId: string
): Promise<Report | null> {
  const me = await requireFaculty();

  // Ownership check.
  const owned = await db()
    .select({ id: schema.course.id })
    .from(schema.course)
    .where(
      and(
        eq(schema.course.id, courseId),
        eq(schema.course.ownerFacultyId, me.id)
      )
    )
    .limit(1);
  if (owned.length === 0) return null;

  const sessionsRows = await db()
    .select({
      id: schema.attendanceSession.id,
      title: schema.attendanceSession.title,
      startsAt: schema.attendanceSession.startsAt,
      sectionId: schema.attendanceSession.sectionId,
      sectionName: schema.section.name,
    })
    .from(schema.attendanceSession)
    .innerJoin(
      schema.section,
      eq(schema.section.id, schema.attendanceSession.sectionId)
    )
    .where(eq(schema.attendanceSession.courseId, courseId))
    .orderBy(asc(schema.attendanceSession.startsAt));
  const sessions: ReportSession[] = sessionsRows;

  const studentsRows = await db()
    .select({
      rosterEntryId: schema.rosterEntry.id,
      studentNumber: schema.rosterEntry.studentNumber,
      fullName: schema.rosterEntry.fullName,
      email: schema.rosterEntry.email,
      sectionId: schema.rosterEntry.sectionId,
      sectionName: schema.section.name,
    })
    .from(schema.rosterEntry)
    .innerJoin(
      schema.section,
      eq(schema.section.id, schema.rosterEntry.sectionId)
    )
    .where(eq(schema.section.courseId, courseId))
    .orderBy(asc(schema.section.name), asc(schema.rosterEntry.fullName));
  const students: ReportStudentRow[] = studentsRows;

  // Only pull submissions tied to sessions belonging to this course.
  const sessionIds = sessions.map((s) => s.id);
  let submissions: ReportSubmissionRow[] = [];
  if (sessionIds.length > 0) {
    const subRows = await db()
      .select({
        rosterEntryId: schema.attendanceSubmission.rosterEntryId,
        sessionId: schema.attendanceSubmission.sessionId,
      })
      .from(schema.attendanceSubmission)
      .innerJoin(
        schema.attendanceSession,
        eq(
          schema.attendanceSession.id,
          schema.attendanceSubmission.sessionId
        )
      )
      .where(eq(schema.attendanceSession.courseId, courseId));
    submissions = subRows.map((r) => ({
      rosterEntryId: r.rosterEntryId,
      sessionId: r.sessionId,
    }));
  }

  return buildReport(sessions, students, submissions);
}
