"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getSessionUser } from "@/lib/guards";
import { getActivePeriod, getEnrollment } from "@/lib/academic";
import { randomId } from "@/lib/id";
import { enrollmentInputSchema } from "./schema";

export type OnboardingResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Submit the onboarding form.
 *
 * - Requires signed-in user with role='student'.
 * - Uses the computed active period (no DB row required).
 * - Upserts enrollment for (userId, activeYear, activeSemester).
 * - Writes fullName to user.name; sets studentNumber if still blank.
 */
export async function submitOnboarding(
  data: unknown
): Promise<OnboardingResult> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Not signed in." };
  if (me.role !== "student") {
    return { ok: false, error: "Only students enroll through this page." };
  }

  const parsed = enrollmentInputSchema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first?.message ?? "Invalid input." };
  }
  const { fullName, studentNumber, sectionId } = parsed.data;

  const period = await getActivePeriod();

  // Verify the section actually exists.
  const sectionRows = await db()
    .select({ id: schema.section.id })
    .from(schema.section)
    .where(eq(schema.section.id, sectionId))
    .limit(1);
  if (sectionRows.length === 0) {
    return { ok: false, error: "That section no longer exists." };
  }

  const d = db();
  const existing = await getEnrollment(
    me.id,
    period.academicYear,
    period.semester
  );

  if (existing) {
    await d
      .update(schema.studentEnrollment)
      .set({ sectionId, updatedAt: new Date() })
      .where(eq(schema.studentEnrollment.id, existing.id));
  } else {
    await d.insert(schema.studentEnrollment).values({
      id: randomId(),
      userId: me.id,
      sectionId,
      academicYear: period.academicYear,
      semester: period.semester,
    });
  }

  const userPatch: Partial<typeof schema.user.$inferInsert> = {
    name: fullName,
    updatedAt: new Date(),
  };
  if (!me.studentNumber || me.studentNumber.trim() === "") {
    userPatch.studentNumber = studentNumber;
  }
  await d.update(schema.user).set(userPatch).where(eq(schema.user.id, me.id));

  revalidatePath("/");
  revalidatePath("/student/enrollment");

  return { ok: true };
}

/**
 * Change section within the current semester. Used by the student settings
 * page. Doesn't touch name/studentNumber.
 */
export async function changeSection(
  sectionId: string
): Promise<OnboardingResult> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Not signed in." };
  if (me.role !== "student") {
    return { ok: false, error: "Only students change their section." };
  }

  const parsed = enrollmentInputSchema.shape.sectionId.safeParse(sectionId);
  if (!parsed.success) {
    return { ok: false, error: "Pick a section." };
  }

  const sectionRows = await db()
    .select({ id: schema.section.id })
    .from(schema.section)
    .where(eq(schema.section.id, parsed.data))
    .limit(1);
  if (sectionRows.length === 0) {
    return { ok: false, error: "That section no longer exists." };
  }

  const period = await getActivePeriod();
  const existing = await getEnrollment(
    me.id,
    period.academicYear,
    period.semester
  );

  if (!existing) {
    await db().insert(schema.studentEnrollment).values({
      id: randomId(),
      userId: me.id,
      sectionId: parsed.data,
      academicYear: period.academicYear,
      semester: period.semester,
    });
  } else {
    await db()
      .update(schema.studentEnrollment)
      .set({ sectionId: parsed.data, updatedAt: new Date() })
      .where(eq(schema.studentEnrollment.id, existing.id));
  }

  revalidatePath("/");
  revalidatePath("/student/enrollment");

  return { ok: true };
}

/**
 * Helper used by the onboarding success flow to navigate server-side.
 */
export async function redirectToHome() {
  redirect("/");
}
