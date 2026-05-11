import {
  pgTable,
  text,
  timestamp,
  smallint,
  boolean,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { section } from "./course";

/**
 * Grading period within a semester.
 */
export const term = pgEnum("term", ["prelim", "midterm", "finals"]);

/**
 * A specific grading period at the school (e.g. "2025-2026, 1st sem, prelim").
 *
 * Exactly one row should have `isActive=true` at any time — that's "the
 * period we're currently in". Use the partial unique index below to enforce
 * that at the DB level.
 *
 * Activate a period via `pnpm tsx db/seed-period.ts` (see that script for
 * semantics).
 */
export const academicPeriod = pgTable(
  "academic_period",
  {
    id: text("id").primaryKey(),
    academicYear: text("academicYear").notNull(), // e.g. "2025-2026"
    semester: smallint("semester").notNull(), // 1 | 2
    term: term("term").notNull(),
    startsAt: timestamp("startsAt", { withTimezone: true, mode: "date" })
      .notNull(),
    endsAt: timestamp("endsAt", { withTimezone: true, mode: "date" })
      .notNull(),
    isActive: boolean("isActive").notNull().default(false),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    uniqueYearSemesterTerm: uniqueIndex(
      "academic_period_year_sem_term_unique"
    ).on(t.academicYear, t.semester, t.term),
    // Partial unique index: only one row may have isActive=true.
    onlyOneActive: uniqueIndex("academic_period_only_one_active")
      .on(t.isActive)
      .where(sql`"isActive" = true`),
  })
);

/**
 * A student's enrollment in a section for a specific semester.
 *
 * `(userId, academicYear, semester)` is unique — a student is in exactly one
 * section per semester. To change section within the current semester, we
 * UPDATE this row. To enroll for a new semester, we INSERT a new row.
 *
 * Term (prelim/midterm/finals) does NOT live here because a student's
 * section doesn't change between prelim and finals of the same semester.
 * Term lives on the active academic_period row and is used by attendance
 * reports to group sessions within a semester.
 */
export const studentEnrollment = pgTable(
  "student_enrollment",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sectionId: text("sectionId")
      .notNull()
      .references(() => section.id, { onDelete: "restrict" }),
    academicYear: text("academicYear").notNull(), // "2025-2026"
    semester: smallint("semester").notNull(), // 1 | 2
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    uniquePerSemester: uniqueIndex(
      "student_enrollment_user_semester_unique"
    ).on(t.userId, t.academicYear, t.semester),
    sectionIdx: index("student_enrollment_section_idx").on(t.sectionId),
    userIdx: index("student_enrollment_user_idx").on(t.userId),
  })
);

export type AcademicPeriod = typeof academicPeriod.$inferSelect;
export type NewAcademicPeriod = typeof academicPeriod.$inferInsert;
export type StudentEnrollment = typeof studentEnrollment.$inferSelect;
export type NewStudentEnrollment = typeof studentEnrollment.$inferInsert;
export type Term = AcademicPeriod["term"];

// Imported at the bottom to avoid a circular if Drizzle ever needs it.
import { sql } from "drizzle-orm";
