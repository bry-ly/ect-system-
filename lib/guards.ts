import { headers as nextHeaders } from "next/headers";
import { auth } from "@/lib/auth";
import type { Role } from "@/db/schema/auth";

export { canAccessAdmin } from "@/lib/role";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  role: Role;
  studentNumber: string | null;
};

/**
 * Resolve the current authenticated user from the request cookies.
 * Returns `null` when not signed in.
 *
 * Usable in:
 *   - Server Components: `const me = await getSessionUser()`
 *   - Route Handlers: same signature
 *   - Server Actions: same signature
 *
 * Do NOT call from `proxy.ts` — the proxy receives a NextRequest directly and
 * should use `getSessionUserFromHeaders(request.headers)` instead to avoid
 * double-awaiting `headers()`.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const hdrs = await nextHeaders();
  return getSessionUserFromHeaders(hdrs);
}

/**
 * Same as `getSessionUser` but accepts a Headers object directly, so it can
 * be called from `proxy.ts` where the request headers are available without
 * needing to call `next/headers`.
 */
export async function getSessionUserFromHeaders(
  hdrs: Headers
): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session?.user) return null;
  return toSessionUser(session.user);
}

/**
 * Throws if the user is not signed in or not faculty/admin.
 *
 * Use at the top of every Server Action that mutates faculty-owned data.
 * The proxy also blocks unauthenticated access to /admin/**, but Server
 * Actions bypass the proxy matcher path rules, so double-checking here is
 * a defense-in-depth requirement documented in the Next.js 16 proxy docs.
 */
export async function requireFaculty(): Promise<SessionUser> {
  const me = await getSessionUser();
  if (!me) {
    throw new Error("UNAUTHENTICATED");
  }
  if (me.role !== "faculty" && me.role !== "admin") {
    throw new Error("FORBIDDEN");
  }
  return me;
}

/**
 * Throws if the user is not signed in or not an admin.
 *
 * Use at the top of every Server Action that performs admin-only work
 * (changing other users' roles, pinning academic periods, system-wide
 * reads). Defense-in-depth on top of the proxy + UI gating.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const me = await getSessionUser();
  if (!me) {
    throw new Error("UNAUTHENTICATED");
  }
  if (me.role !== "admin") {
    throw new Error("FORBIDDEN");
  }
  return me;
}

function toSessionUser(u: unknown): SessionUser {
  const user = u as Record<string, unknown>;
  return {
    id: String(user.id),
    email: String(user.email),
    name: String(user.name ?? ""),
    image: (user.image as string | null | undefined) ?? null,
    role: ((user.role as Role | undefined) ?? "student") as Role,
    studentNumber:
      (user.studentNumber as string | null | undefined) ?? null,
  };
}
