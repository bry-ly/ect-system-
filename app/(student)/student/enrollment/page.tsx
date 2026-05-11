import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getSessionUser } from "@/lib/guards";
import {
  getActivePeriod,
  getCurrentEnrollment,
  formatSemesterLabel,
  formatPeriodLabel,
} from "@/lib/academic";
import OnboardingForm from "../../onboarding/onboarding-form";
import ChangeSectionCard from "./change-section-card";

/**
 * /student/enrollment — view current enrollment and change section.
 *
 * If no enrollment exists for the current semester (e.g., the semester
 * just rolled over), inlines the onboarding form so the student can
 * enroll fresh.
 */
export default async function EnrollmentPage() {
  const me = (await getSessionUser())!;
  const period = await getActivePeriod();
  const current = await getCurrentEnrollment(me.id);

  const sections = await db()
    .select({
      sectionId: schema.section.id,
      sectionName: schema.section.name,
      courseId: schema.course.id,
      courseCode: schema.course.code,
      courseName: schema.course.name,
    })
    .from(schema.section)
    .innerJoin(schema.course, eq(schema.course.id, schema.section.courseId))
    .orderBy(asc(schema.course.code), asc(schema.section.name));

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <span className="text-muted-foreground text-xs uppercase tracking-[0.2em]">
          Enrollment — {formatPeriodLabel(period)}
        </span>
        <h1 className="text-2xl font-semibold">My enrollment</h1>
        <p className="text-muted-foreground text-sm">
          Your current section for this semester. You can change it anytime
          while the semester is active.
        </p>
      </header>

      {current ? (
        <ChangeSectionCard
          currentSectionId={current.enrollment.sectionId}
          currentCourseLabel={`${current.course.code} — ${current.course.name}`}
          currentSectionLabel={current.section.name}
          semesterLabel={formatSemesterLabel(period)}
          sections={sections}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="border-border rounded-md border p-4 text-sm">
            <p className="font-medium">
              You&apos;re not enrolled for {formatSemesterLabel(period)} yet.
            </p>
            <p className="text-muted-foreground mt-1">
              Pick your course and section below to enroll for this semester.
            </p>
          </div>
          <OnboardingForm
            defaultFullName={me.name ?? ""}
            defaultStudentNumber={me.studentNumber ?? ""}
            sections={sections}
          />
        </div>
      )}

      <Link
        href="/"
        className="text-muted-foreground hover:text-foreground mt-2 text-sm underline underline-offset-4"
      >
        ← Back home
      </Link>
    </main>
  );
}
