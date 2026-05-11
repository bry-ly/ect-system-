/**
 * Promote an existing user to a given role (admin | faculty).
 *
 * Usage (after the user has signed in once with Google so the row exists):
 *   pnpm tsx db/seed-role.ts admin   user@example.com
 *   pnpm tsx db/seed-role.ts faculty user@example.com [second@x.com ...]
 *
 * Only "admin" and "faculty" are accepted; "student" is the default role
 * on sign-up and isn't settable through this helper.
 */
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { db, schema } from "./client";

config({ path: ".env", quiet: true });

const VALID_ROLES = ["admin", "faculty"] as const;
type AllowedRole = (typeof VALID_ROLES)[number];

async function main() {
  const [roleArg, ...emails] = process.argv.slice(2);

  if (!roleArg || emails.length === 0) {
    console.error(
      "Usage: pnpm tsx db/seed-role.ts <admin|faculty> <email> [<email>...]"
    );
    process.exit(1);
  }

  if (!VALID_ROLES.includes(roleArg as AllowedRole)) {
    console.error(
      `✗ role must be one of ${VALID_ROLES.join(", ")}, got "${roleArg}"`
    );
    process.exit(1);
  }
  const role = roleArg as AllowedRole;

  for (const rawEmail of emails) {
    const email = rawEmail.trim().toLowerCase();
    const updated = await db()
      .update(schema.user)
      .set({ role, updatedAt: new Date() })
      .where(eq(schema.user.email, email))
      .returning({ id: schema.user.id, email: schema.user.email });

    if (updated.length === 0) {
      console.warn(
        `⚠ no user found for ${email}; have they signed in with Google at least once?`
      );
    } else {
      console.log(`✓ ${email} -> role=${role}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
