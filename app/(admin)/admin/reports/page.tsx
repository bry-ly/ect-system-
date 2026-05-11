import Link from "next/link";
import { getCourseReport, listFacultyCoursesForReports } from "./actions";
import { formatDateTime } from "@/lib/format";
import type { ReportCell } from "./aggregate";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const courseId =
    typeof params.course === "string" ? params.course : undefined;

  const courses = await listFacultyCoursesForReports();
  const selected = courseId
    ? courses.find((c) => c.courseId === courseId)
    : undefined;
  const report = courseId ? await getCourseReport(courseId) : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-muted-foreground text-sm">
          Per-course attendance history and per-student percentages.
        </p>
      </header>

      {courses.length === 0 ? (
        <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
          You have no courses yet.{" "}
          <Link href="/admin/courses" className="text-primary ml-1 underline">
            Create one first
          </Link>
          .
        </div>
      ) : (
        <form
          action="/admin/reports"
          method="GET"
          className="flex items-end gap-2"
        >
          <label className="flex flex-col gap-1.5 text-xs">
            Course
            <select
              name="course"
              defaultValue={courseId ?? ""}
              className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
            >
              <option value="" disabled>
                Select course…
              </option>
              {courses.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.courseCode} — {c.courseName}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="bg-primary text-primary-foreground hover:bg-primary/90 h-8 rounded-md px-3 text-xs"
          >
            View
          </button>
        </form>
      )}

      {report && selected && (
        <ReportTable
          courseCode={selected.courseCode}
          courseName={selected.courseName}
          report={report}
        />
      )}
    </div>
  );
}

function ReportTable({
  courseCode,
  courseName,
  report,
}: {
  courseCode: string;
  courseName: string;
  report: Awaited<ReturnType<typeof getCourseReport>> & object;
}) {
  if (report.students.length === 0) {
    return (
      <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
        No students on the class list for this course yet.
      </div>
    );
  }
  if (report.sessions.length === 0) {
    return (
      <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
        No attendance sessions for this course yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">
        {courseCode} — {courseName}
      </h2>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr className="border-b text-left">
              <th className="sticky left-0 bg-background px-2 py-2 font-medium">
                Student
              </th>
              <th className="px-2 py-2 font-medium">Section</th>
              {report.sessions.map((s) => (
                <th key={s.id} className="px-2 py-2 font-medium">
                  <Link
                    href={`/admin/sessions/${s.id}`}
                    className="hover:underline"
                  >
                    <div className="whitespace-nowrap">{s.title}</div>
                    <div className="text-muted-foreground text-[10px] font-normal">
                      {formatDateTime(s.startsAt, { dateOnly: true })}
                    </div>
                  </Link>
                </th>
              ))}
              <th className="px-2 py-2 font-medium">%</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((stu) => (
              <tr key={stu.rosterEntryId} className="border-b">
                <td className="sticky left-0 bg-background px-2 py-2">
                  <div className="font-medium">{stu.fullName}</div>
                  <div className="text-muted-foreground font-mono text-[10px]">
                    {stu.studentNumber}
                  </div>
                </td>
                <td className="px-2 py-2">{stu.sectionName}</td>
                {report.sessions.map((s) => (
                  <td key={s.id} className="px-2 py-2 text-center">
                    <Cell cell={stu.cells[s.id]} />
                  </td>
                ))}
                <td className="px-2 py-2 font-medium">
                  {stu.applicableCount === 0 ? "–" : `${stu.percentage}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Cell({ cell }: { cell: ReportCell }) {
  if (cell === "attended")
    return (
      <span
        className="text-green-600 dark:text-green-400"
        aria-label="Attended"
      >
        ✓
      </span>
    );
  if (cell === "absent")
    return (
      <span className="text-destructive" aria-label="Absent">
        ✗
      </span>
    );
  return (
    <span className="text-muted-foreground" aria-label="Not applicable">
      –
    </span>
  );
}
