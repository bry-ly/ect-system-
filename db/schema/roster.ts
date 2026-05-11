import { pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { section } from "./course";

/**
 * A student on a section's roster.
 *
 * Populated by CSV upload. A student is uniquely identified within a section
 * by both their email (for OAuth matching) and studentNumber (for manual
 * submissions). Re-uploading the same CSV upserts by (sectionId, email).
 */
export const rosterEntry = pgTable(
  "roster_entry",
  {
    id: text("id").primaryKey(),
    sectionId: text("sectionId")
      .notNull()
      .references(() => section.id, { onDelete: "cascade" }),
    studentNumber: text("studentNumber").notNull(),
    fullName: text("fullName").notNull(),
    email: text("email").notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    uniqueEmailPerSection: uniqueIndex("roster_section_email_unique").on(
      t.sectionId,
      t.email
    ),
    uniqueStudentNumberPerSection: uniqueIndex(
      "roster_section_student_number_unique"
    ).on(t.sectionId, t.studentNumber),
  })
);

export type RosterEntry = typeof rosterEntry.$inferSelect;
export type NewRosterEntry = typeof rosterEntry.$inferInsert;
