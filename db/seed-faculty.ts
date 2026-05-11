/**
 * Promote an existing user to role='faculty'.
 *
 * Usage (after the user has signed in once with Google so the row exists):
 *   pnpm tsx db/seed-faculty.ts user@example.com
 *
 * Optionally pass multiple emails:
 *   pnpm tsx db/seed-faculty.ts first@x.com second@x.com
 */
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { db, schema } from "./client";

config({ path: ".env", quiet: true });

async function main() {
  const emails = process.argv.slice(2).map((s) => s.trim().toLowerCase());
  if (emails.length === 0) {
    console.error("Usage: pnpm tsx db/seed-faculty.ts <email> [<email>...]");
    process.exit(1);
  }

  for (const email of emails) {
    const updated = await db()
      .update(schema.user)
      .set({ role: "faculty", updatedAt: new Date() })
      .where(eq(schema.user.email, email))
      .returning({ id: schema.user.id, email: schema.user.email });

    if (updated.length === 0) {
      console.warn(
        `⚠ no user found for ${email}; have they signed in with Google at least once?`
      );
    } else {
      console.log(`✓ ${email} -> role=faculty`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
