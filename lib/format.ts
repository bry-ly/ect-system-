/**
 * Format a Date for display in the faculty dashboard.
 *
 * Always rendered in Asia/Manila (per the project's target audience), even
 * though the DB stores UTC and the input may come in any zone.
 */
const MANILA = "Asia/Manila";

export function formatDateTime(
  d: Date,
  opts: { timeOnly?: boolean; dateOnly?: boolean } = {}
): string {
  if (opts.timeOnly) {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: MANILA,
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  }
  if (opts.dateOnly) {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: MANILA,
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(d);
  }
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: MANILA,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}
