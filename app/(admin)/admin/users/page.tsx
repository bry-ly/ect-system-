import type { Role } from "@/db/schema/auth";
import { listUsers, countUsersByRole } from "./actions";
import UsersClient from "./users-client";
import { getSessionUser } from "@/lib/guards";

/**
 * /admin/users — admin-only user management.
 *
 * Role is enforced by the proxy; each server action also calls
 * requireAdmin() so direct calls are safe.
 */
export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = (await getSessionUser())!;

  const params = await searchParams;
  const search = typeof params.search === "string" ? params.search : "";
  const roleParam =
    typeof params.role === "string" ? (params.role as Role | "all") : "all";

  const [users, roleCounts] = await Promise.all([
    listUsers({ search, role: roleParam }),
    countUsersByRole(),
  ]);

  return (
    <UsersClient
      currentUserId={me.id}
      initialUsers={users}
      roleCounts={roleCounts}
      initialSearch={search}
      initialRoleFilter={roleParam}
    />
  );
}
