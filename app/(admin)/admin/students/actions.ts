"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db/client";
import { requireFaculty } from "@/lib/guards";
import { randomId } from "@/lib/id";
import { parseRosterCsv, type RosterRejection } from "./parse";

export type SectionForRoster = {
  sectionId: string;
  sectionName: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  rosterCount: number;
};

export type StudentRow = {
  id: string;
  studentNumber: string;
  fullName: string;
  email: string;
  sectionName: string;
  courseCode: string;
};

/**
 * List all students across the current faculty's sections.
 */
export async function listStudents(): Promise<StudentRow[]> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      id: schema.rosterEntry.id,
      studentNumber: schema.rosterEntry.studentNumber,
      fullName: schema.rosterEntry.fullName,
      email: schema.rosterEntry.email,
      sectionName: schema.section.name,
      courseCode: schema.course.code,
    })
    .from(schema.rosterEntry)
    .innerJoin(
      schema.section,
      eq(schema.section.id, schema.rosterEntry.sectionId)
    )
    .innerJoin(schema.course, eq(schema.course.id, schema.section.courseId))
    .where(eq(schema.course.ownerFacultyId, me.id))
    .orderBy(asc(schema.course.code), asc(schema.section.name), asc(schema.rosterEntry.fullName));
  return rows;
}

/**
 * List sections owned by the current faculty, with their current student
 * count, for the students-upload UI dropdown.
 */
export async function listFacultySections(): Promise<SectionForRoster[]> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      sectionId: schema.section.id,
      sectionName: schema.section.name,
      courseId: schema.course.id,
      courseCode: schema.course.code,
      courseName: schema.course.name,
      rosterCount: sql<number>`count(${schema.rosterEntry.id})`.as(
        "roster_count"
      ),
    })
    .from(schema.section)
    .innerJoin(schema.course, eq(schema.course.id, schema.section.courseId))
    .leftJoin(
      schema.rosterEntry,
      eq(schema.rosterEntry.sectionId, schema.section.id)
    )
    .where(eq(schema.course.ownerFacultyId, me.id))
    .groupBy(
      schema.section.id,
      schema.section.name,
      schema.course.id,
      schema.course.code,
      schema.course.name
    )
    .orderBy(asc(schema.course.code), asc(schema.section.name));
  return rows.map((r) => ({
    sectionId: r.sectionId,
    sectionName: r.sectionName,
    courseId: r.courseId,
    courseCode: r.courseCode,
    courseName: r.courseName,
    rosterCount: Number(r.rosterCount),
  }));
}

export type UploadResult =
  | {
      ok: true;
      added: number;
      updated: number;
      rejected: RosterRejection[];
    }
  | { ok: false; error: string };

/**
 * Upsert student entries for a section from a CSV payload.
 *
 * - Ownership check: the section's parent course must be owned by the caller.
 * - Per-row upsert on (sectionId, email). If the inbound studentNumber
 *   conflicts with a different row in the same section, that row is rejected
 *   (returned in `rejected[]`) rather than aborting the whole upload.
 */
export async function uploadRoster(
  sectionId: string,
  csvText: string
): Promise<UploadResult> {
  const me = await requireFaculty();

  const owned = await db()
    .select({ id: schema.section.id })
    .from(schema.section)
    .innerJoin(schema.course, eq(schema.course.id, schema.section.courseId))
    .where(
      and(
        eq(schema.section.id, sectionId),
        eq(schema.course.ownerFacultyId, me.id)
      )
    )
    .limit(1);
  if (owned.length === 0) {
    return { ok: false, error: "Section not found." };
  }

  const { rows, rejected } = parseRosterCsv(csvText);
  if (rows.length === 0 && rejected.length === 0) {
    return { ok: false, error: "CSV is empty." };
  }

  let added = 0;
  let updated = 0;
  const runtimeRejected: RosterRejection[] = [...rejected];

  for (const r of rows) {
    try {
      const res = await db()
        .insert(schema.rosterEntry)
        .values({
          id: randomId(),
          sectionId,
          studentNumber: r.studentNumber,
          fullName: r.fullName,
          email: r.email,
        })
        .onConflictDoUpdate({
          target: [schema.rosterEntry.sectionId, schema.rosterEntry.email],
          set: {
            studentNumber: r.studentNumber,
            fullName: r.fullName,
          },
        })
        .returning({
          id: schema.rosterEntry.id,
          // xmax = 0 means INSERT; non-zero means UPDATE. Postgres-specific
          // but correct for Neon.
          inserted: sql<boolean>`xmax = 0`,
        });
      if (res[0]?.inserted) added += 1;
      else updated += 1;
    } catch (err) {
      if (isUniqueViolation(err)) {
        runtimeRejected.push({
          lineNumber: -1,
          raw: [r.studentNumber, r.fullName, r.email],
          reason: `studentNumber ${r.studentNumber} conflicts with another student already in this section`,
        });
      } else {
        throw err;
      }
    }
  }

  revalidatePath("/admin/students");
  return { ok: true, added, updated, rejected: runtimeRejected };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}
