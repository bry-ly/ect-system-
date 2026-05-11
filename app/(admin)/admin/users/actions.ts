"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { requireAdmin } from "@/lib/guards";
import type { Role } from "@/db/schema/auth";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  studentNumber: string | null;
  createdAt: Date;
};

const VALID_ROLES = ["student", "faculty", "admin"] as const;

const setRoleInputSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(VALID_ROLES),
});

export type RoleUpdateResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * List users with optional search (name/email ILIKE) and optional role filter.
 * Ordered by created-at desc so newest signups surface first.
 */
export async function listUsers(opts?: {
  search?: string;
  role?: Role | "all";
}): Promise<UserRow[]> {
  await requireAdmin();

  const search = opts?.search?.trim();
  const roleFilter = opts?.role && opts.role !== "all" ? opts.role : null;

  const conditions = [];
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        ilike(schema.user.name, pattern),
        ilike(schema.user.email, pattern),
        ilike(schema.user.studentNumber, pattern)
      )
    );
  }
  if (roleFilter) {
    conditions.push(eq(schema.user.role, roleFilter));
  }

  const where = conditions.length === 0 ? undefined : and(...conditions);

  const rows = await db()
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      image: schema.user.image,
      role: schema.user.role,
      studentNumber: schema.user.studentNumber,
      createdAt: schema.user.createdAt,
    })
    .from(schema.user)
    .where(where)
    .orderBy(sql`${schema.user.createdAt} desc`);

  return rows.map((r) => ({
    ...r,
    image: r.image ?? null,
    studentNumber: r.studentNumber ?? null,
  }));
}

/**
 * Counts of users per role. Used by the Users page header + Overview.
 */
export async function countUsersByRole(): Promise<Record<Role, number>> {
  await requireAdmin();

  const rows = await db()
    .select({
      role: schema.user.role,
      count: count(),
    })
    .from(schema.user)
    .groupBy(schema.user.role);

  const totals: Record<Role, number> = { student: 0, faculty: 0, admin: 0 };
  for (const r of rows) {
    totals[r.role as Role] = Number(r.count);
  }
  return totals;
}

/**
 * Change a user's role. Admin-only. Prevents the caller from demoting
 * themselves (which could lock every admin out). Also prevents demoting
 * the last remaining admin — there must always be at least one.
 */
export async function setUserRole(
  data: unknown
): Promise<RoleUpdateResult> {
  const me = await requireAdmin();

  const parsed = setRoleInputSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { userId, role } = parsed.data;

  if (me.id === userId && role !== "admin") {
    return {
      ok: false,
      error: "You can't demote yourself. Ask another admin to change your role.",
    };
  }

  // Look up the target user once.
  const target = await db()
    .select({ id: schema.user.id, role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  if (target.length === 0) {
    return { ok: false, error: "That user no longer exists." };
  }

  // Prevent demoting the last admin (site would be un-administrable).
  if (target[0].role === "admin" && role !== "admin") {
    const adminCount = await db()
      .select({ count: count() })
      .from(schema.user)
      .where(eq(schema.user.role, "admin"));
    if (Number(adminCount[0]?.count ?? 0) <= 1) {
      return {
        ok: false,
        error: "Can't demote the last admin. Promote someone else first.",
      };
    }
  }

  await db()
    .update(schema.user)
    .set({ role, updatedAt: new Date() })
    .where(eq(schema.user.id, userId));

  // Invalidate the target user's active sessions so the new role takes
  // effect on their next request (instead of waiting up to `maxAge` for
  // their signed cookie cache to expire). They'll be bounced to /sign-in
  // on their next protected page view. This also covers the "other
  // account is still logged in with stale role" case.
  await db()
    .delete(schema.session)
    .where(eq(schema.session.userId, userId));

  revalidatePath("/admin/users");
  revalidatePath("/admin/overview");
  return { ok: true };
}
