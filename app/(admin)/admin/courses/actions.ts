"use server";

import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db/client";
import { requireFaculty } from "@/lib/guards";
import { randomId } from "@/lib/id";
import { courseInputSchema, sectionInputSchema } from "./schema";

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

// ---- Queries --------------------------------------------------------------

export type CourseWithSections = {
  id: string;
  code: string;
  name: string;
  sections: { id: string; name: string; createdAt: Date }[];
};

/**
 * List courses owned by the current faculty, with their sections.
 * Throws UNAUTHENTICATED / FORBIDDEN via requireFaculty.
 */
export async function listCoursesWithSections(): Promise<CourseWithSections[]> {
  const me = await requireFaculty();
  const rows = await db()
    .select({
      courseId: schema.course.id,
      courseCode: schema.course.code,
      courseName: schema.course.name,
      sectionId: schema.section.id,
      sectionName: schema.section.name,
      sectionCreatedAt: schema.section.createdAt,
    })
    .from(schema.course)
    .leftJoin(schema.section, eq(schema.section.courseId, schema.course.id))
    .where(eq(schema.course.ownerFacultyId, me.id))
    .orderBy(asc(schema.course.code), asc(schema.section.name));

  const map = new Map<string, CourseWithSections>();
  for (const r of rows) {
    let c = map.get(r.courseId);
    if (!c) {
      c = {
        id: r.courseId,
        code: r.courseCode,
        name: r.courseName,
        sections: [],
      };
      map.set(r.courseId, c);
    }
    if (r.sectionId && r.sectionName && r.sectionCreatedAt) {
      c.sections.push({
        id: r.sectionId,
        name: r.sectionName,
        createdAt: r.sectionCreatedAt,
      });
    }
  }
  return Array.from(map.values());
}

// ---- Mutations ------------------------------------------------------------

export async function createCourse(formData: FormData): Promise<ActionResult> {
  const me = await requireFaculty();
  const parsed = courseInputSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await db().insert(schema.course).values({
      id: randomId(),
      code: parsed.data.code,
      name: parsed.data.name,
      ownerFacultyId: me.id,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return {
        ok: false,
        error: `You already have a course with code "${parsed.data.code}".`,
      };
    }
    throw err;
  }

  revalidatePath("/admin/courses");
  return { ok: true };
}

export async function updateCourse(
  courseId: string,
  formData: FormData
): Promise<ActionResult> {
  const me = await requireFaculty();
  const parsed = courseInputSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const updated = await db()
    .update(schema.course)
    .set({ code: parsed.data.code, name: parsed.data.name })
    .where(
      and(
        eq(schema.course.id, courseId),
        eq(schema.course.ownerFacultyId, me.id)
      )
    )
    .returning({ id: schema.course.id });

  if (updated.length === 0) {
    return { ok: false, error: "Course not found." };
  }

  revalidatePath("/admin/courses");
  return { ok: true };
}

export async function deleteCourse(courseId: string): Promise<ActionResult> {
  const me = await requireFaculty();
  const deleted = await db()
    .delete(schema.course)
    .where(
      and(
        eq(schema.course.id, courseId),
        eq(schema.course.ownerFacultyId, me.id)
      )
    )
    .returning({ id: schema.course.id });
  if (deleted.length === 0) return { ok: false, error: "Course not found." };
  revalidatePath("/admin/courses");
  return { ok: true };
}

export async function createSection(
  courseId: string,
  formData: FormData
): Promise<ActionResult> {
  const me = await requireFaculty();
  const parsed = sectionInputSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid input",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  // Ownership check: confirm the course belongs to the current faculty.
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
  if (owned.length === 0) {
    return { ok: false, error: "Course not found." };
  }

  try {
    await db().insert(schema.section).values({
      id: randomId(),
      courseId,
      name: parsed.data.name,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return {
        ok: false,
        error: `Section "${parsed.data.name}" already exists in this course.`,
      };
    }
    throw err;
  }

  revalidatePath("/admin/courses");
  return { ok: true };
}

export async function deleteSection(sectionId: string): Promise<ActionResult> {
  const me = await requireFaculty();

  // Ownership check via join: can only delete a section under a course you own.
  const own = await db()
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
  if (own.length === 0) return { ok: false, error: "Section not found." };

  await db().delete(schema.section).where(eq(schema.section.id, sectionId));
  revalidatePath("/admin/courses");
  return { ok: true };
}

// ---- Helpers --------------------------------------------------------------

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}
