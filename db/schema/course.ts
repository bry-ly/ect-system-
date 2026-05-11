import { pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * A course offered by a faculty member. Scoped to one faculty owner.
 * `code` is free-text (e.g. "CS301") — not unique globally; two faculty
 * may teach different sections of the same course code.
 */
export const course = pgTable(
  "course",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    ownerFacultyId: text("ownerFacultyId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    // Prevent the same faculty accidentally creating two "CS301"s.
    uniqueCodePerOwner: uniqueIndex("course_owner_code_unique").on(
      t.ownerFacultyId,
      t.code
    ),
  })
);

/**
 * A section within a course (e.g. "BSIT 3A"). Uniqueness of name is scoped
 * to the parent course.
 */
export const section = pgTable(
  "section",
  {
    id: text("id").primaryKey(),
    courseId: text("courseId")
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    uniqueNamePerCourse: uniqueIndex("section_course_name_unique").on(
      t.courseId,
      t.name
    ),
  })
);

export type Course = typeof course.$inferSelect;
export type NewCourse = typeof course.$inferInsert;
export type Section = typeof section.$inferSelect;
export type NewSection = typeof section.$inferInsert;
