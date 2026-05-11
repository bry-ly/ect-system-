import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type {
  StudentEnrollment,
  Section,
  Course,
  Term,
} from "@/db/schema";

/**
 * Compact description of an academic period that doesn't depend on a DB
 * row. This is what the rest of the app uses — `getActivePeriod()` always
 * returns one of these whether or not an admin has pinned a specific row.
 */
export type PeriodInfo = {
  academicYear: string; // "2025-2026"
  semester: 1 | 2;
  term: Term;
  source: "db" | "computed";
};

/**
 * Infer the current academic period from the calendar.
 *
 * Philippine school-year heuristic:
 *   - Jul–Dec → 1st sem of "Y-(Y+1)"
 *   - Jan–Jun → 2nd sem of "(Y-1)-Y"
 *
 * Term is split roughly into thirds within the semester. This is only a
 * default; an admin can pin a different term by inserting a row in
 * academic_period with isActive=true.
 */
export function computeCurrentPeriod(
  now: Date = new Date()
): Omit<PeriodInfo, "source"> {
  const m = now.getMonth() + 1; // 1..12
  const y = now.getFullYear();

  if (m >= 7) {
    // 1st sem
    const term: Term = m <= 8 ? "prelim" : m <= 10 ? "midterm" : "finals";
    return { academicYear: `${y}-${y + 1}`, semester: 1, term };
  }
  // 2nd sem
  const term: Term = m <= 2 ? "prelim" : m <= 4 ? "midterm" : "finals";
  return { academicYear: `${y - 1}-${y}`, semester: 2, term };
}

/**
 * Return the currently active academic period.
 *
 * If an admin has pinned a row (`academic_period.isActive = true`), that
 * row wins. Otherwise the period is computed from today's date. Never
 * returns null — enrollment is not blocked by a missing DB row.
 */
export async function getActivePeriod(): Promise<PeriodInfo> {
  const rows = await db()
    .select({
      academicYear: schema.academicPeriod.academicYear,
      semester: schema.academicPeriod.semester,
      term: schema.academicPeriod.term,
    })
    .from(schema.academicPeriod)
    .where(eq(schema.academicPeriod.isActive, true))
    .limit(1);

  const row = rows[0];
  if (row) {
    return {
      academicYear: row.academicYear,
      semester: row.semester === 2 ? 2 : 1,
      term: row.term,
      source: "db",
    };
  }

  return { ...computeCurrentPeriod(), source: "computed" };
}

/**
 * Look up a student's enrollment for a specific year+semester.
 */
export async function getEnrollment(
  userId: string,
  academicYear: string,
  semester: number
): Promise<StudentEnrollment | null> {
  const rows = await db()
    .select()
    .from(schema.studentEnrollment)
    .where(
      and(
        eq(schema.studentEnrollment.userId, userId),
        eq(schema.studentEnrollment.academicYear, academicYear),
        eq(schema.studentEnrollment.semester, semester)
      )
    )
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Return the student's enrollment for the currently active academic period,
 * joined with course + section. `null` when the student has not enrolled
 * for the current semester.
 */
export type CurrentEnrollment = {
  enrollment: StudentEnrollment;
  section: Section;
  course: Course;
  period: PeriodInfo;
};

export async function getCurrentEnrollment(
  userId: string
): Promise<CurrentEnrollment | null> {
  const period = await getActivePeriod();

  const rows = await db()
    .select({
      enrollment: schema.studentEnrollment,
      section: schema.section,
      course: schema.course,
    })
    .from(schema.studentEnrollment)
    .innerJoin(
      schema.section,
      eq(schema.section.id, schema.studentEnrollment.sectionId)
    )
    .innerJoin(
      schema.course,
      eq(schema.course.id, schema.section.courseId)
    )
    .where(
      and(
        eq(schema.studentEnrollment.userId, userId),
        eq(schema.studentEnrollment.academicYear, period.academicYear),
        eq(schema.studentEnrollment.semester, period.semester)
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return { ...row, period };
}

/**
 * "1st sem 2025-2026 · Prelim".
 */
export function formatPeriodLabel(p: {
  academicYear: string;
  semester: number;
  term: Term;
}): string {
  const sem = p.semester === 1 ? "1st sem" : "2nd sem";
  const term = p.term.charAt(0).toUpperCase() + p.term.slice(1);
  return `${sem} ${p.academicYear} · ${term}`;
}

/**
 * "1st sem 2025-2026" — use for enrollment (term-independent).
 */
export function formatSemesterLabel(p: {
  academicYear: string;
  semester: number;
}): string {
  const sem = p.semester === 1 ? "1st sem" : "2nd sem";
  return `${sem} ${p.academicYear}`;
}
