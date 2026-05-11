import type { AttendanceStatus } from "@/db/schema/attendance";

export type SessionWindow = {
  startsAt: Date;
  endsAt: Date;
  manualOpenedAt: Date | null;
  manualClosedAt: Date | null;
};

/**
 * Compute the effective status of an attendance session at a given moment.
 *
 * Precedence (highest → lowest):
 *   1. `manualClosedAt` set and in the past → closed
 *   2. `manualOpenedAt` set and in the past → open (still closed once
 *      `endsAt` is reached, even without a manual close)
 *   3. Scheduled window: `now < startsAt` → scheduled,
 *      `now >= endsAt` → closed,
 *      otherwise → open.
 */
export function effectiveStatus(
  session: SessionWindow,
  now: Date = new Date()
): AttendanceStatus {
  if (session.manualClosedAt && session.manualClosedAt <= now) {
    return "closed";
  }
  if (session.manualOpenedAt && session.manualOpenedAt <= now) {
    return now >= session.endsAt ? "closed" : "open";
  }
  if (now < session.startsAt) return "scheduled";
  if (now >= session.endsAt) return "closed";
  return "open";
}
