import {
  pgTable,
  text,
  timestamp,
  pgEnum,
  boolean,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { course, section } from "./course";
import { rosterEntry } from "./roster";

export const attendanceStatus = pgEnum("attendance_status", [
  "scheduled",
  "open",
  "closed",
]);

/**
 * An attendance session created by a faculty for a specific course/section.
 *
 * Effective status is computed by `effectiveStatus(session, now)` in
 * lib/session-status.ts — do NOT trust the raw `status` column alone;
 * the time window and manual override columns take precedence.
 *
 * - `manualOpenedAt` is only meaningful when it is non-null AND before `now`;
 *   it lets faculty open a session before its scheduled `startsAt`.
 * - `manualClosedAt` forces the session closed regardless of the window.
 */
export const attendanceSession = pgTable(
  "attendance_session",
  {
    id: text("id").primaryKey(),
    facultyId: text("facultyId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    courseId: text("courseId")
      .references(() => course.id, { onDelete: "cascade" }),
    sectionId: text("sectionId")
      .references(() => section.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    token: text("token").notNull().unique(),
    startsAt: timestamp("startsAt", { withTimezone: true, mode: "date" })
      .notNull(),
    endsAt: timestamp("endsAt", { withTimezone: true, mode: "date" })
      .notNull(),
    // `status` is a denormalized best-effort hint; readers MUST reconcile
    // with the time window + manual overrides. Kept as a column for cheap
    // sorting/filtering in list views.
    status: attendanceStatus("status").notNull().default("scheduled"),
    manualOpenedAt: timestamp("manualOpenedAt", {
      withTimezone: true,
      mode: "date",
    }),
    manualClosedAt: timestamp("manualClosedAt", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    facultyIdx: index("attendance_session_faculty_idx").on(t.facultyId),
    sectionIdx: index("attendance_session_section_idx").on(t.sectionId),
  })
);

/**
 * A student's attendance submission for a session.
 *
 * Uniqueness on (sessionId, studentNumber) enforces one-shot per student.
 * Name/section/course are snapshotted from the form so the record is
 * self-describing even if the roster later changes.
 */
export const attendanceSubmission = pgTable(
  "attendance_submission",
  {
    id: text("id").primaryKey(),
    sessionId: text("sessionId")
      .notNull()
      .references(() => attendanceSession.id, { onDelete: "cascade" }),
    rosterEntryId: text("rosterEntryId").references(() => rosterEntry.id, {
      onDelete: "set null",
    }),
    userId: text("userId").references(() => user.id, { onDelete: "set null" }),
    studentNumber: text("studentNumber").notNull(),
    fullName: text("fullName").notNull(),
    section: text("section").notNull(),
    course: text("course").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    accuracyMeters: real("accuracyMeters"),
    address: text("address"),
    verified: boolean("verified").notNull().default(false),
    submittedAt: timestamp("submittedAt", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    uniquePerSession: uniqueIndex(
      "attendance_submission_session_student_unique"
    ).on(t.sessionId, t.studentNumber),
    sessionIdx: index("attendance_submission_session_idx").on(t.sessionId),
  })
);

export type AttendanceSession = typeof attendanceSession.$inferSelect;
export type NewAttendanceSession = typeof attendanceSession.$inferInsert;
export type AttendanceSubmission = typeof attendanceSubmission.$inferSelect;
export type NewAttendanceSubmission = typeof attendanceSubmission.$inferInsert;
export type AttendanceStatus = AttendanceSession["status"];
