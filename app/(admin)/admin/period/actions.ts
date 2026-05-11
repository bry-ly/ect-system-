"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireAdmin } from "@/lib/guards";
import { randomId } from "@/lib/id";
import type { AcademicPeriod, Term } from "@/db/schema";

const TERMS: readonly Term[] = ["prelim", "midterm", "finals"] as const;

const periodInputSchema = z.object({
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Use the format "2025-2026"'),
  semester: z.coerce.number().int().min(1).max(2),
  term: z.enum(TERMS),
  startsAt: z.string().min(1, "Pick a start date"),
  endsAt: z.string().min(1, "Pick an end date"),
  activate: z.boolean().optional(),
});

export type PeriodResult = { ok: true } | { ok: false; error: string };

export async function listPeriods(): Promise<AcademicPeriod[]> {
  await requireAdmin();
  const rows = await db()
    .select()
    .from(schema.academicPeriod)
    .orderBy(
      desc(schema.academicPeriod.isActive),
      desc(schema.academicPeriod.startsAt)
    );
  return rows;
}

/**
 * Create or update an academic period. If `activate` is true, deactivates
 * every other row so this one is the sole active period.
 */
export async function upsertPeriod(data: unknown): Promise<PeriodResult> {
  await requireAdmin();

  const parsed = periodInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }
  const { academicYear, semester, term, startsAt, endsAt, activate } =
    parsed.data;

  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (!(start instanceof Date) || isNaN(start.getTime())) {
    return { ok: false, error: "Invalid start date." };
  }
  if (!(end instanceof Date) || isNaN(end.getTime())) {
    return { ok: false, error: "Invalid end date." };
  }
  if (end <= start) {
    return { ok: false, error: "End date must be after start date." };
  }

  const d = db();

  // Transactions aren't available on every driver here; do the
  // deactivate-then-upsert in sequence. The partial unique index guarantees
  // only one isActive row exists at rest.
  if (activate) {
    await d
      .update(schema.academicPeriod)
      .set({ isActive: false })
      .where(eq(schema.academicPeriod.isActive, true));
  }

  const existing = await d
    .select({ id: schema.academicPeriod.id })
    .from(schema.academicPeriod)
    .where(
      and(
        eq(schema.academicPeriod.academicYear, academicYear),
        eq(schema.academicPeriod.semester, semester),
        eq(schema.academicPeriod.term, term)
      )
    )
    .limit(1);

  if (existing[0]) {
    await d
      .update(schema.academicPeriod)
      .set({
        startsAt: start,
        endsAt: end,
        isActive: activate ?? false,
      })
      .where(eq(schema.academicPeriod.id, existing[0].id));
  } else {
    await d.insert(schema.academicPeriod).values({
      id: randomId(),
      academicYear,
      semester,
      term,
      startsAt: start,
      endsAt: end,
      isActive: activate ?? false,
    });
  }

  revalidatePath("/admin/period");
  revalidatePath("/admin/overview");
  return { ok: true };
}

/**
 * Mark a specific period row active. Deactivates all others.
 */
export async function activatePeriod(periodId: string): Promise<PeriodResult> {
  await requireAdmin();
  if (!periodId) return { ok: false, error: "Missing period id." };

  const rows = await db()
    .select({ id: schema.academicPeriod.id })
    .from(schema.academicPeriod)
    .where(eq(schema.academicPeriod.id, periodId))
    .limit(1);
  if (rows.length === 0) {
    return { ok: false, error: "That period no longer exists." };
  }

  await db()
    .update(schema.academicPeriod)
    .set({ isActive: false })
    .where(eq(schema.academicPeriod.isActive, true));

  await db()
    .update(schema.academicPeriod)
    .set({ isActive: true })
    .where(eq(schema.academicPeriod.id, periodId));

  revalidatePath("/admin/period");
  revalidatePath("/admin/overview");
  return { ok: true };
}

/**
 * Clear the pinned active period; reverts the system to the date-derived
 * period (lib/academic.computeCurrentPeriod).
 */
export async function clearActivePeriod(): Promise<PeriodResult> {
  await requireAdmin();
  await db()
    .update(schema.academicPeriod)
    .set({ isActive: false })
    .where(eq(schema.academicPeriod.isActive, true));
  revalidatePath("/admin/period");
  revalidatePath("/admin/overview");
  return { ok: true };
}
