import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getSessionUser } from "@/lib/guards";
import {
  getActivePeriod,
  getCurrentEnrollment,
  formatSemesterLabel,
} from "@/lib/academic";
import { SignOutButton } from "@/components/sign-out-button";
import OnboardingForm from "./onboarding-form";

/**
 * First-time student onboarding. Captures full name, student number, and
 * section. No need for an admin to pre-seed the semester — the active
 * period is computed from today's date unless overridden in the DB.
 */
export default async function OnboardingPage() {
  const me = (await getSessionUser())!;
  const period = await getActivePeriod();

  const current = await getCurrentEnrollment(me.id);
  if (current) {
    redirect("/");
  }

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

  if (sections.length === 0) {
    return <NoSections />;
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4 py-8 sm:py-16">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col items-center gap-3">
          <Image
            src="/ECT-LOGO.png"
            alt="ECT Department logo"
            width={457}
            height={546}
            priority
            className="h-auto w-24"
          />
          <div className="flex flex-col items-center gap-1 text-center">
            <span className="text-muted-foreground text-xs uppercase tracking-[0.2em]">
              ECT System — {formatSemesterLabel(period)}
            </span>
            <h1 className="text-2xl font-semibold">
              Welcome! Let&apos;s enroll you.
            </h1>
            <p className="text-muted-foreground text-sm">
              Enter your details and pick the section you&apos;re taking this
              semester. You can change your section later from settings.
            </p>
          </div>
        </div>
        <OnboardingForm
          defaultFullName={me.name ?? ""}
          defaultStudentNumber={me.studentNumber ?? ""}
          sections={sections}
        />
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4"
          >
            ← Back home
          </Link>
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}

function NoSections() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <Image
        src="/ECT-LOGO.png"
        alt="ECT Department logo"
        width={457}
        height={546}
        priority
        className="h-auto w-24"
      />
      <div className="flex max-w-sm flex-col items-center gap-2 text-center">
        <h1 className="text-xl font-semibold">No sections yet</h1>
        <p className="text-muted-foreground text-sm">
          Your instructors haven&apos;t set up sections in the system yet.
          Please check back later.
        </p>
      </div>
    </main>
  );
}
