"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toastAction } from "@/lib/toast";
import { formatDateTime } from "@/lib/format";
import { setUserRole, type UserRow } from "./actions";
import type { Role } from "@/db/schema/auth";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
  { value: "admin", label: "Admin" },
];

function getInitials(name: string, email: string): string {
  const trimmed = name.trim();
  if (trimmed) {
    const letters = trimmed
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("");
    if (letters) return letters.toUpperCase();
  }
  return email[0]?.toUpperCase() ?? "?";
}

function roleBadgeVariant(role: Role) {
  if (role === "admin") return "default" as const;
  if (role === "faculty") return "secondary" as const;
  return "outline" as const;
}

export default function UsersClient({
  currentUserId,
  initialUsers,
  roleCounts,
  initialSearch,
  initialRoleFilter,
}: {
  currentUserId: string;
  initialUsers: UserRow[];
  roleCounts: Record<Role, number>;
  initialSearch: string;
  initialRoleFilter: Role | "all";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(initialSearch);
  const [roleFilter, setRoleFilter] = useState<Role | "all">(initialRoleFilter);
  const [, startTransition] = useTransition();
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);

  function apply(nextSearch: string, nextRole: Role | "all") {
    const params = new URLSearchParams(searchParams.toString());
    if (nextSearch) params.set("search", nextSearch);
    else params.delete("search");
    if (nextRole !== "all") params.set("role", nextRole);
    else params.delete("role");
    startTransition(() => {
      router.replace(`/admin/users?${params.toString()}`, { scroll: false });
    });
  }

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    apply(search.trim(), roleFilter);
  }

  async function handleRoleChange(userId: string, nextRole: Role) {
    setPendingUserId(userId);
    await toastAction(
      () => setUserRole({ userId, role: nextRole }),
      {
        loading: "Updating role…",
        success: "Role updated",
      }
    );
    setPendingUserId(null);
    router.refresh();
  }

  const total =
    roleCounts.student + roleCounts.faculty + roleCounts.admin;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-muted-foreground text-sm">
          Everyone with an account. Change roles to grant faculty access or
          promote another admin.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="outline">{total} total</Badge>
          <Badge variant="outline">{roleCounts.student} students</Badge>
          <Badge variant="outline">{roleCounts.faculty} faculty</Badge>
          <Badge variant="outline">{roleCounts.admin} admins</Badge>
        </div>
      </header>

      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <input
          type="search"
          placeholder="Search by name, email, or student number"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-border bg-background focus-visible:ring-ring h-9 flex-1 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none sm:min-w-64"
        />
        <div className="flex gap-2">
          <select
            value={roleFilter}
            onChange={(e) => {
              const next = e.target.value as Role | "all";
              setRoleFilter(next);
              apply(search.trim(), next);
            }}
            className="border-border bg-background focus-visible:ring-ring h-9 flex-1 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none sm:flex-none"
          >
            <option value="all">All roles</option>
            <option value="student">Students</option>
            <option value="faculty">Faculty</option>
            <option value="admin">Admins</option>
          </select>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </div>
      </form>

      <div className="border-border overflow-x-auto rounded-md border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
            <tr>
              <th className="px-4 py-2 text-left font-medium">User</th>
              <th className="px-4 py-2 text-left font-medium">Student #</th>
              <th className="px-4 py-2 text-left font-medium">Joined</th>
              <th className="px-4 py-2 text-left font-medium">Role</th>
            </tr>
          </thead>
          <tbody>
            {initialUsers.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="text-muted-foreground px-4 py-8 text-center text-sm"
                >
                  No users match those filters.
                </td>
              </tr>
            )}
            {initialUsers.map((u) => {
              const isSelf = u.id === currentUserId;
              const pending = pendingUserId === u.id;
              return (
                <tr
                  key={u.id}
                  className="border-border/60 border-t align-middle"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar size="sm">
                        <AvatarImage
                          src={u.image ?? undefined}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                        />
                        <AvatarFallback>
                          {getInitials(u.name, u.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium">
                          {u.name || "(no name)"}
                          {isSelf && (
                            <span className="text-muted-foreground ml-1 text-xs font-normal">
                              (you)
                            </span>
                          )}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {u.email}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {u.studentNumber ?? "—"}
                  </td>
                  <td className="text-muted-foreground px-4 py-3 text-xs">
                    {formatDateTime(u.createdAt, { dateOnly: true })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Badge variant={roleBadgeVariant(u.role)}>{u.role}</Badge>
                      <select
                        value={u.role}
                        disabled={pending}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as Role)
                        }
                        className="border-border bg-background focus-visible:ring-ring h-8 rounded-md border px-2 text-xs focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
                      >
                        {ROLE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
