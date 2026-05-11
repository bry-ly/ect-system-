export type ReportSession = {
  id: string;
  title: string;
  startsAt: Date;
  sectionId: string | null;
  sectionName: string;
};

export type ReportStudentRow = {
  rosterEntryId: string;
  studentNumber: string;
  fullName: string;
  email: string;
  sectionId: string;
  sectionName: string;
};

export type ReportSubmissionRow = {
  rosterEntryId: string | null;
  sessionId: string;
};

export type ReportCell = "attended" | "absent" | "unavailable";

export type ReportStudent = ReportStudentRow & {
  cells: Record<string /* sessionId */, ReportCell>;
  attendedCount: number;
  applicableCount: number;
  percentage: number; // 0..100, rounded to 1 decimal
};

export type Report = {
  sessions: ReportSession[];
  students: ReportStudent[];
};

/**
 * Build a per-course attendance matrix.
 *
 * For each (student, session) pair:
 *   - 'attended' if any submission exists linking rosterEntryId → sessionId.
 *   - 'unavailable' if the session's section does not match the student's
 *     section (the student wasn't expected to be there).
 *   - 'absent' otherwise.
 *
 * Attendance percentage is computed over 'applicable' cells only (i.e.,
 * excluding 'unavailable').
 */
export function buildReport(
  sessions: ReportSession[],
  students: ReportStudentRow[],
  submissions: ReportSubmissionRow[]
): Report {
  const attendedByStudent = new Map<string, Set<string>>();
  for (const s of submissions) {
    if (!s.rosterEntryId) continue;
    let set = attendedByStudent.get(s.rosterEntryId);
    if (!set) {
      set = new Set<string>();
      attendedByStudent.set(s.rosterEntryId, set);
    }
    set.add(s.sessionId);
  }

  const out: ReportStudent[] = students.map((stu) => {
    const attended = attendedByStudent.get(stu.rosterEntryId) ?? new Set();
    const cells: Record<string, ReportCell> = {};
    let attendedCount = 0;
    let applicableCount = 0;
    for (const sess of sessions) {
      if (sess.sectionId !== stu.sectionId) {
        cells[sess.id] = "unavailable";
        continue;
      }
      applicableCount += 1;
      if (attended.has(sess.id)) {
        cells[sess.id] = "attended";
        attendedCount += 1;
      } else {
        cells[sess.id] = "absent";
      }
    }
    const percentage =
      applicableCount === 0
        ? 0
        : Math.round((attendedCount / applicableCount) * 1000) / 10;
    return {
      ...stu,
      cells,
      attendedCount,
      applicableCount,
      percentage,
    };
  });

  return { sessions, students: out };
}
