/**
 * Create and/or activate an academic period.
 *
 * Usage:
 *   pnpm tsx db/seed-period.ts <academicYear> <semester> <term> [<daysFromNowStart> <daysFromNowEnd>]
 *
 * Examples:
 *   # Activate prelim of 1st sem 2025-2026, period runs today through +21 days
 *   pnpm tsx db/seed-period.ts 2025-2026 1 prelim 0 21
 *
 *   # Same but omit dates -> today through +30 days
 *   pnpm tsx db/seed-period.ts 2025-2026 1 prelim
 *
 * Guarantees:
 *   - Row is upserted on (academicYear, semester, term).
 *   - Exactly one row is active after this runs: the one you just specified.
 *     All other rows are flipped to isActive=false.
 */
import { config } from "dotenv";
import { and, eq } from "drizzle-orm";
import { randomId } from "../lib/id";
import { db, schema } from "./client";

config({ path: ".env", quiet: true });

const VALID_TERMS = ["prelim", "midterm", "finals"] as const;
type Term = (typeof VALID_TERMS)[number];

async function main() {
  const [yearArg, semArg, termArg, startArg, endArg] = process.argv.slice(2);

  if (!yearArg || !semArg || !termArg) {
    console.error(
      "Usage: pnpm tsx db/seed-period.ts <academicYear> <semester> <term> [<daysFromNowStart> <daysFromNowEnd>]"
    );
    console.error("  academicYear: e.g. 2025-2026");
    console.error("  semester:     1 or 2");
    console.error("  term:         prelim | midterm | finals");
    process.exit(1);
  }

  if (!/^\d{4}-\d{4}$/.test(yearArg)) {
    console.error(`✗ academicYear must look like "2025-2026", got "${yearArg}"`);
    process.exit(1);
  }

  const semester = Number(semArg);
  if (semester !== 1 && semester !== 2) {
    console.error(`✗ semester must be 1 or 2, got "${semArg}"`);
    process.exit(1);
  }

  if (!VALID_TERMS.includes(termArg as Term)) {
    console.error(
      `✗ term must be one of ${VALID_TERMS.join(", ")}, got "${termArg}"`
    );
    process.exit(1);
  }
  const term = termArg as Term;

  const now = new Date();
  const startsAt = new Date(now);
  startsAt.setDate(now.getDate() + (startArg ? Number(startArg) : 0));
  const endsAt = new Date(now);
  endsAt.setDate(now.getDate() + (endArg ? Number(endArg) : 30));

  if (endsAt <= startsAt) {
    console.error("✗ end date must be after start date");
    process.exit(1);
  }

  const d = db();

  // 1. Deactivate everything first so we can safely activate the new one
  //    without tripping the partial unique index mid-transaction.
  await d
    .update(schema.academicPeriod)
    .set({ isActive: false })
    .where(eq(schema.academicPeriod.isActive, true));

  // 2. Upsert the target row (matched by year+semester+term) and activate it.
  const existing = await d
    .select()
    .from(schema.academicPeriod)
    .where(
      and(
        eq(schema.academicPeriod.academicYear, yearArg),
        eq(schema.academicPeriod.semester, semester),
        eq(schema.academicPeriod.term, term)
      )
    )
    .limit(1);

  if (existing[0]) {
    await d
      .update(schema.academicPeriod)
      .set({ startsAt, endsAt, isActive: true })
      .where(eq(schema.academicPeriod.id, existing[0].id));
    console.log(
      `✓ updated + activated ${yearArg} sem${semester} ${term} (${startsAt.toISOString().slice(0, 10)} → ${endsAt.toISOString().slice(0, 10)})`
    );
  } else {
    await d.insert(schema.academicPeriod).values({
      id: randomId(),
      academicYear: yearArg,
      semester,
      term,
      startsAt,
      endsAt,
      isActive: true,
    });
    console.log(
      `✓ created + activated ${yearArg} sem${semester} ${term} (${startsAt.toISOString().slice(0, 10)} → ${endsAt.toISOString().slice(0, 10)})`
    );
  }

  // Sanity-check: exactly one active.
  const activeRows = await d
    .select({ id: schema.academicPeriod.id })
    .from(schema.academicPeriod)
    .where(eq(schema.academicPeriod.isActive, true));
  if (activeRows.length !== 1) {
    console.error(
      `✗ internal error: expected 1 active period, found ${activeRows.length}`
    );
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
