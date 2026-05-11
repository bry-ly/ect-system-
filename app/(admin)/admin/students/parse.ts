import { z } from "zod";
import { parseCsv } from "@/lib/csv";

export type ParsedRosterRow = {
  studentNumber: string;
  fullName: string;
  email: string;
};

export type RosterRejection = {
  lineNumber: number; // 1-based (excluding header)
  raw: string[];
  reason: string;
};

export type RosterParseResult = {
  rows: ParsedRosterRow[];
  rejected: RosterRejection[];
};

const rowSchema = z.object({
  studentNumber: z
    .string()
    .trim()
    .min(1, "studentNumber is required")
    .max(32, "studentNumber too long"),
  fullName: z
    .string()
    .trim()
    .min(1, "fullName is required")
    .max(128, "fullName too long"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("invalid email")
    .max(254, "email too long"),
});

const REQUIRED_HEADERS = ["studentNumber", "fullName", "email"] as const;

/**
 * Parse + validate a roster CSV.
 *
 * Required header row (case-sensitive): `studentNumber,fullName,email`.
 * Returns an object with the accepted rows and any rejected rows with a
 * per-row reason. Rejections do NOT abort the parse — the faculty can review
 * them in the UI and decide whether to upload the rest.
 *
 * Also deduplicates within the CSV itself: rows with duplicate email or
 * studentNumber are flagged as rejected after the first occurrence, so
 * we don't hit a unique-violation on insert.
 */
export function parseRosterCsv(csvText: string): RosterParseResult {
  const raw = parseCsv(csvText);
  if (raw.length === 0) {
    return { rows: [], rejected: [] };
  }

  const header = raw[0].map((s) => s.trim());
  const missing = REQUIRED_HEADERS.filter((h) => !header.includes(h));
  if (missing.length > 0) {
    return {
      rows: [],
      rejected: [
        {
          lineNumber: 0,
          raw: header,
          reason: `Missing required header(s): ${missing.join(", ")}. Expected columns: ${REQUIRED_HEADERS.join(", ")}.`,
        },
      ],
    };
  }

  const idx = {
    studentNumber: header.indexOf("studentNumber"),
    fullName: header.indexOf("fullName"),
    email: header.indexOf("email"),
  };

  const rows: ParsedRosterRow[] = [];
  const rejected: RosterRejection[] = [];
  const seenEmails = new Set<string>();
  const seenStudentNumbers = new Set<string>();

  for (let i = 1; i < raw.length; i++) {
    const r = raw[i];
    // Skip fully empty rows (e.g., trailing blank line).
    if (r.every((f) => f.trim() === "")) continue;

    const candidate = {
      studentNumber: r[idx.studentNumber] ?? "",
      fullName: r[idx.fullName] ?? "",
      email: r[idx.email] ?? "",
    };

    const parsed = rowSchema.safeParse(candidate);
    if (!parsed.success) {
      rejected.push({
        lineNumber: i,
        raw: r,
        reason: parsed.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; "),
      });
      continue;
    }

    if (seenEmails.has(parsed.data.email)) {
      rejected.push({
        lineNumber: i,
        raw: r,
        reason: `duplicate email in CSV: ${parsed.data.email}`,
      });
      continue;
    }
    if (seenStudentNumbers.has(parsed.data.studentNumber)) {
      rejected.push({
        lineNumber: i,
        raw: r,
        reason: `duplicate studentNumber in CSV: ${parsed.data.studentNumber}`,
      });
      continue;
    }

    seenEmails.add(parsed.data.email);
    seenStudentNumbers.add(parsed.data.studentNumber);
    rows.push(parsed.data);
  }

  return { rows, rejected };
}
