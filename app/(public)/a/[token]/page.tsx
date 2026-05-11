import { and, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { notFound } from "next/navigation";
import Image from "next/image";
import { db, schema } from "@/db/client";
import { auth } from "@/lib/auth";
import { effectiveStatus } from "@/lib/session-status";
import { formatDateTime } from "@/lib/format";
import AttendanceForm from "./attendance-form";

export default async function AttendanceLandingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const rows = await db()
    .select({
      id: schema.attendanceSession.id,
      title: schema.attendanceSession.title,
      token: schema.attendanceSession.token,
      sectionId: schema.attendanceSession.sectionId,
      startsAt: schema.attendanceSession.startsAt,
      endsAt: schema.attendanceSession.endsAt,
      manualOpenedAt: schema.attendanceSession.manualOpenedAt,
      manualClosedAt: schema.attendanceSession.manualClosedAt,
      courseCode: schema.course.code,
      courseName: schema.course.name,
      sectionName: schema.section.name,
    })
    .from(schema.attendanceSession)
    .leftJoin(
      schema.course,
      eq(schema.course.id, schema.attendanceSession.courseId)
    )
    .leftJoin(
      schema.section,
      eq(schema.section.id, schema.attendanceSession.sectionId)
    )
    .where(eq(schema.attendanceSession.token, token))
    .limit(1);

  if (rows.length === 0) notFound();
  const s = rows[0];
  const status = effectiveStatus(s);

  // Try to read the current better-auth session. If the student is signed
  // in AND their email is on this section's roster, prefill the form and
  // mark them verifiable.
  const hdrs = await nextHeaders();
  const session = await auth.api.getSession({ headers: hdrs });
  let signedIn: {
    email: string;
    name: string;
    image: string | null;
    matchedStudentNumber: string | null;
    matchedFullName: string | null;
  } | null = null;
  if (session?.user) {
    const u = session.user as {
      email: string;
      name: string;
      image?: string | null;
    };
    let matchedStudentNumber: string | null = null;
    let matchedFullName: string | null = null;
    if (u.email && s.sectionId) {
      const match = await db()
        .select({
          studentNumber: schema.rosterEntry.studentNumber,
          fullName: schema.rosterEntry.fullName,
        })
        .from(schema.rosterEntry)
        .where(
          and(
            eq(schema.rosterEntry.sectionId, s.sectionId),
            eq(schema.rosterEntry.email, u.email.toLowerCase())
          )
        )
        .limit(1);
      if (match.length > 0) {
        matchedStudentNumber = match[0].studentNumber;
        matchedFullName = match[0].fullName;
      }
    }
    signedIn = {
      email: u.email,
      name: u.name ?? "",
      image: u.image ?? null,
      matchedStudentNumber,
      matchedFullName,
    };
  }

  return (
    <main className="flex flex-1 flex-col items-center p-4 py-8 sm:py-16">
      <div className="flex w-full max-w-md flex-col gap-4">
        <div className="flex items-center gap-2">
          <Image
            src="/ECT-LOGO.png"
            alt="ECT Department logo"
            width={457}
            height={546}
            priority
            className="h-auto w-8 shrink-0"
          />
          <span className="text-muted-foreground text-xs uppercase tracking-[0.2em]">
            ECT Attendance
          </span>
        </div>
        <header className="flex flex-col gap-1">
          {(s.courseCode || s.sectionName) && (
            <span className="text-muted-foreground text-xs uppercase tracking-wide">
              {[s.courseCode, s.sectionName].filter(Boolean).join(" · ")}
            </span>
          )}
          <h1 className="text-2xl font-semibold">{s.title}</h1>
          <p className="text-muted-foreground text-sm">
            {formatDateTime(s.startsAt)} –{" "}
            {formatDateTime(s.endsAt, { timeOnly: true })}
          </p>
        </header>

        {status === "scheduled" && (
          <ScheduledNotice startsAt={s.startsAt.toISOString()} />
        )}
        {status === "closed" && <ClosedNotice />}
        {status === "open" && (
          <AttendanceForm
            token={s.token}
            course={s.courseCode ? `${s.courseCode} — ${s.courseName}` : ""}
            section={s.sectionName ?? ""}
            signedIn={signedIn}
          />
        )}
      </div>
    </main>
  );
}

function ScheduledNotice({ startsAt }: { startsAt: string }) {
  return (
    <div className="border-border flex flex-col gap-2 rounded-md border p-4 text-sm">
      <span className="font-medium">This session hasn&apos;t started yet.</span>
      <span className="text-muted-foreground">
        Please check back at {new Date(startsAt).toLocaleString()}.
      </span>
    </div>
  );
}

function ClosedNotice() {
  return (
    <div className="border-destructive/30 bg-destructive/5 text-destructive flex flex-col gap-2 rounded-md border p-4 text-sm">
      <span className="font-medium">This session is closed.</span>
      <span>Contact your instructor if you think this is a mistake.</span>
    </div>
  );
}
