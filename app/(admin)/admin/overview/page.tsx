import Link from "next/link";
import { and, count, eq, gte, lte } from "drizzle-orm";
import {
  CalendarCheckIcon,
  BookOpenIcon,
  UsersThreeIcon,
  ShieldStarIcon,
  CalendarBlankIcon,
  ClipboardTextIcon,
  StackIcon,
} from "@phosphor-icons/react/dist/ssr";
import { db, schema } from "@/db/client";
import {
  getActivePeriod,
  formatPeriodLabel,
} from "@/lib/academic";
import { countUsersByRole } from "../users/actions";

/**
 * /admin/overview — admin-only system overview. Role enforced by proxy.
 */
export default async function OverviewPage() {
  const period = await getActivePeriod();

  const [
    userCounts,
    courseCountRow,
    sectionCountRow,
    sessionCountRow,
    submissionCountRow,
    enrollmentCountRow,
  ] = await Promise.all([
    countUsersByRole(),
    db().select({ c: count() }).from(schema.course),
    db().select({ c: count() }).from(schema.section),
    db().select({ c: count() }).from(schema.attendanceSession),
    db().select({ c: count() }).from(schema.attendanceSubmission),
    db()
      .select({ c: count() })
      .from(schema.studentEnrollment)
      .where(
        and(
          eq(schema.studentEnrollment.academicYear, period.academicYear),
          eq(schema.studentEnrollment.semester, period.semester)
        )
      ),
  ]);

  // Sessions that fall within the active period window (if the period is
  // DB-pinned we can use its startsAt/endsAt; for computed periods we skip
  // this bucket since we don't have a window).
  let sessionsThisPeriod: number | null = null;
  if (period.source === "db") {
    const rows = await db()
      .select({ c: count() })
      .from(schema.academicPeriod)
      .where(
        and(
          eq(schema.academicPeriod.academicYear, period.academicYear),
          eq(schema.academicPeriod.semester, period.semester),
          eq(schema.academicPeriod.term, period.term)
        )
      );
    if (Number(rows[0]?.c ?? 0) > 0) {
      const p = await db()
        .select()
        .from(schema.academicPeriod)
        .where(eq(schema.academicPeriod.isActive, true))
        .limit(1);
      if (p[0]) {
        const windowRows = await db()
          .select({ c: count() })
          .from(schema.attendanceSession)
          .where(
            and(
              gte(schema.attendanceSession.startsAt, p[0].startsAt),
              lte(schema.attendanceSession.startsAt, p[0].endsAt)
            )
          );
        sessionsThisPeriod = Number(windowRows[0]?.c ?? 0);
      }
    }
  }

  const totalUsers =
    userCounts.student + userCounts.faculty + userCounts.admin;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">System overview</h1>
        <p className="text-muted-foreground text-sm">
          Counts across every faculty and every module. Active period:{" "}
          <span className="font-medium">{formatPeriodLabel(period)}</span>{" "}
          <span className="text-muted-foreground">
            ({period.source === "db" ? "pinned" : "computed"})
          </span>
        </p>
      </header>

      <section
        aria-label="User counts"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          icon={UsersThreeIcon}
          label="Total users"
          value={totalUsers}
        />
        <StatCard
          icon={UsersThreeIcon}
          label="Students"
          value={userCounts.student}
        />
        <StatCard
          icon={ShieldStarIcon}
          label="Faculty"
          value={userCounts.faculty}
        />
        <StatCard
          icon={ShieldStarIcon}
          label="Admins"
          value={userCounts.admin}
        />
      </section>

      <section
        aria-label="Attendance module"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          icon={BookOpenIcon}
          label="Courses"
          value={Number(courseCountRow[0]?.c ?? 0)}
        />
        <StatCard
          icon={StackIcon}
          label="Sections"
          value={Number(sectionCountRow[0]?.c ?? 0)}
        />
        <StatCard
          icon={CalendarCheckIcon}
          label="Sessions (all time)"
          value={Number(sessionCountRow[0]?.c ?? 0)}
          subtext={
            sessionsThisPeriod !== null
              ? `${sessionsThisPeriod} in the active period window`
              : undefined
          }
        />
        <StatCard
          icon={ClipboardTextIcon}
          label="Submissions"
          value={Number(submissionCountRow[0]?.c ?? 0)}
        />
      </section>

      <section
        aria-label="Enrollment"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          icon={CalendarBlankIcon}
          label="Enrolled this semester"
          value={Number(enrollmentCountRow[0]?.c ?? 0)}
          subtext={formatPeriodLabel(period)}
        />
      </section>

      <section className="flex flex-wrap gap-2">
        <Link
          href="/admin/users"
          className="border-border hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-xs"
        >
          Manage users →
        </Link>
        <Link
          href="/admin/period"
          className="border-border hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-xs"
        >
          Pin academic period →
        </Link>
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  subtext,
}: {
  icon: React.ComponentType<{ className?: string; weight?: "regular" | "fill" }>;
  label: string;
  value: number;
  subtext?: string;
}) {
  return (
    <div className="border-border flex flex-col gap-2 rounded-md border p-4">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">
          {label}
        </span>
        <Icon className="text-muted-foreground size-4" />
      </div>
      <span className="text-3xl font-semibold tabular-nums">{value}</span>
      {subtext && (
        <span className="text-muted-foreground text-xs">{subtext}</span>
      )}
    </div>
  );
}
