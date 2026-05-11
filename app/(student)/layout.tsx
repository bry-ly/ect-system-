import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/guards";

/**
 * Layout shared by student-only routes (/onboarding, /student/**).
 *
 * - Anonymous → /sign-in with redirect back
 * - Faculty / admin → /admin (they don't have enrollments)
 * - Students → pass through
 *
 * Role enforcement also happens in `proxy.ts`, but the layout is a
 * defense-in-depth check in case the proxy matcher changes.
 */
export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const me = await getSessionUser();
  if (!me) {
    redirect("/sign-in?redirect=/onboarding");
  }
  if (me.role !== "student") {
    redirect("/admin/sessions");
  }

  return <div className="flex min-h-full flex-1 flex-col">{children}</div>;
}
