import type { Role } from "@/db/schema/auth";

/**
 * Pure helpers: decide what a given role may do. Kept in its own module
 * (no next/headers or db dependencies) so it can be safely imported by
 * proxy.ts, unit tests, and any edge-runtime code.
 */

export function canAccessAdmin(role: Role | null | undefined): boolean {
  return role === "faculty" || role === "admin";
}

export function isAdmin(role: Role | null | undefined): boolean {
  return role === "admin";
}
