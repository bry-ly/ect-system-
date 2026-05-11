import Image from "next/image";
import Link from "next/link";
import {
  CalendarCheckIcon,
  WarningIcon,
  SparkleIcon,
  ArrowRightIcon,
} from "@phosphor-icons/react/dist/ssr";
import { getSessionUser } from "@/lib/guards";
import { getCurrentEnrollment, formatSemesterLabel } from "@/lib/academic";
import { SignOutButton } from "@/components/sign-out-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type ModuleCard = {
  label: string;
  description: string;
  status: "available" | "coming-soon";
  icon: React.ComponentType<{ className?: string; weight?: "regular" | "fill" }>;
};

const modules: ModuleCard[] = [
  {
    label: "Attendance",
    description:
      "QR-code attendance sessions, student class lists, reports, and GPS-verified sign-ins.",
    status: "available",
    icon: CalendarCheckIcon,
  },
];

function getInitials(name: string, email: string): string {
  const trimmed = name.trim();
  if (trimmed) {
    const letters = trimmed
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("");
    if (letters) return letters.toUpperCase();
  }
  return email[0]?.toUpperCase() ?? "?";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const forbidden = params.forbidden === "1";
  const me = await getSessionUser();

  const enrollment =
    me && me.role === "student" ? await getCurrentEnrollment(me.id) : null;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* -------- Top bar -------- */}
      <header className="border-border flex items-center justify-between border-b px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/ECT-LOGO.png"
            alt="ECT Department logo"
            width={457}
            height={546}
            priority
            className="h-auto w-8"
          />
          <span className="text-sm font-semibold">ECT System</span>
        </Link>

        <div className="flex items-center gap-3">
          {!me && (
            <Link
              href="/sign-in"
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center rounded-md px-3 text-sm font-medium"
            >
              Sign in
            </Link>
          )}
          {me && (
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 sm:flex">
                <Avatar size="sm">
                  <AvatarImage
                    src={me.image ?? undefined}
                    alt={me.name}
                    referrerPolicy="no-referrer"
                  />
                  <AvatarFallback>
                    {getInitials(me.name, me.email)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-medium">{me.name}</span>
                  <span className="text-muted-foreground text-[10px]">
                    {me.email}
                  </span>
                </div>
              </div>
              <SignOutButton variant="outline" />
            </div>
          )}
        </div>
      </header>

      {/* -------- Main -------- */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero */}
        <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col gap-5">
            <span className="text-muted-foreground text-xs uppercase tracking-[0.2em]">
              Electronics and Computer Technology Department
            </span>
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
              ECT System
            </h1>
            <p className="text-muted-foreground max-w-lg text-base leading-relaxed sm:text-lg">
              A growing suite of department tools. Students sign in to enroll
              and mark attendance. Faculty sign in to manage sessions and
              reports.
            </p>

            {forbidden && (
              <div
                className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2 rounded-md border p-3 text-sm"
                role="alert"
              >
                <WarningIcon className="mt-0.5 shrink-0" />
                <span>
                  Your account doesn&apos;t have faculty access. Ask an admin
                  to promote your account, then reload.
                </span>
              </div>
            )}

            <div className="mt-2">
              <ContextualCta me={me} enrollment={enrollment} />
            </div>
          </div>

          {/* Decorative logo panel */}
          <div className="relative hidden lg:flex lg:justify-end">
            <div className="bg-muted/30 ring-border flex aspect-square w-full max-w-sm items-center justify-center rounded-xl p-6 ring-1">
              <Image
                src="/ECT-LOGO.png"
                alt="ECT Department logo"
                width={457}
                height={546}
                priority
                className="h-auto w-full max-w-[260px]"
              />
            </div>
          </div>
        </section>

        {/* Modules */}
        <section aria-labelledby="modules-heading" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2
              id="modules-heading"
              className="text-muted-foreground text-xs font-medium uppercase tracking-[0.2em]"
            >
              Modules
            </h2>
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <SparkleIcon className="size-3" />
              More in development
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((m) => {
              const Icon = m.icon;
              return (
                <article
                  key={m.label}
                  className="border-border flex flex-col gap-3 rounded-md border p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="bg-muted flex size-10 items-center justify-center rounded-md">
                      <Icon className="size-5" />
                    </div>
                    {m.status === "available" ? (
                      <span className="text-primary bg-primary/10 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider">
                        Available
                      </span>
                    ) : (
                      <span className="text-muted-foreground bg-muted rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider">
                        Soon
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-semibold">{m.label}</h3>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {m.description}
                    </p>
                  </div>
                </article>
              );
            })}

            {/* Placeholder "coming soon" slots so the grid doesn't collapse
                to a single column when there's only one live module. */}
            <article className="border-border/50 border-dashed text-muted-foreground flex flex-col items-center justify-center gap-2 rounded-md border p-4 text-center text-xs">
              <SparkleIcon className="size-4" />
              <span>Another module, coming soon</span>
            </article>
            <article className="border-border/50 border-dashed text-muted-foreground hidden flex-col items-center justify-center gap-2 rounded-md border p-4 text-center text-xs lg:flex">
              <SparkleIcon className="size-4" />
              <span>Another module, coming soon</span>
            </article>
          </div>
        </section>
      </main>
    </div>
  );
}

/**
 * The primary call-to-action shown under the hero copy. Changes based on
 * the visitor's state:
 *   - anonymous                    → Sign in button
 *   - student without enrollment   → "Finish enrolling" card
 *   - student with enrollment      → enrollment summary
 *   - faculty / admin              → Go to dashboard
 */
function ContextualCta({
  me,
  enrollment,
}: {
  me: Awaited<ReturnType<typeof getSessionUser>>;
  enrollment: Awaited<ReturnType<typeof getCurrentEnrollment>>;
}) {
  if (!me) {
    return (
      <Link
        href="/sign-in"
        className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 w-full max-w-sm items-center justify-center gap-2 rounded-md px-5 text-sm font-medium"
      >
        Sign in with Google <ArrowRightIcon weight="bold" />
      </Link>
    );
  }

  if (me.role !== "student") {
    return (
      <Link
        href="/admin/sessions"
        className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 w-full max-w-sm items-center justify-center gap-2 rounded-md px-5 text-sm font-medium"
      >
        Go to dashboard <ArrowRightIcon weight="bold" />
      </Link>
    );
  }

  if (!enrollment) {
    return (
      <div className="border-primary/30 bg-primary/5 flex w-full max-w-md flex-col gap-3 rounded-md border p-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold">Finish enrolling</span>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Before you can mark attendance on this semester&apos;s sessions,
            tell us your student number and pick your section.
          </p>
        </div>
        <Link
          href="/onboarding"
          className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 w-fit items-center gap-2 rounded-md px-3 text-sm font-medium"
        >
          Enroll now <ArrowRightIcon weight="bold" />
        </Link>
      </div>
    );
  }

  return (
    <div className="border-border flex w-full max-w-md flex-col gap-2 rounded-md border p-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-muted-foreground text-[10px] font-medium uppercase tracking-[0.15em]">
          Your enrollment — {formatSemesterLabel(enrollment.period)}
        </span>
        <span className="text-base font-semibold">
          {enrollment.course.code} — {enrollment.course.name}
        </span>
        <span className="text-muted-foreground text-sm">
          Section {enrollment.section.name}
        </span>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <Link
          href="/student/enrollment"
          className="text-primary underline underline-offset-4"
        >
          Change section
        </Link>
      </div>
    </div>
  );
}
