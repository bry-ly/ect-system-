import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromHeaders } from "@/lib/guards";
import { canAccessAdmin, isAdmin } from "@/lib/role";
import { getActivePeriod, getEnrollment } from "@/lib/academic";

/**
 * Admin-only sub-paths under /admin/**. Faculty can read/write everything
 * else under /admin, but these paths are cross-faculty operations and are
 * restricted to role='admin'.
 */
const ADMIN_ONLY_PREFIXES = [
  "/admin/users",
  "/admin/period",
  "/admin/overview",
];

/**
 * Role + enrollment guard.
 *
 * Paths handled (see matcher below):
 *
 *   /admin/**            — faculty+admin by default. The prefixes in
 *                          ADMIN_ONLY_PREFIXES additionally require
 *                          role='admin' (send non-admins back to
 *                          /admin/sessions).
 *
 *   /onboarding          — student-only. Anonymous → /sign-in.
 *                          Faculty/admin → /admin/sessions.
 *                          Already-enrolled student → /.
 *
 *   /student/**          — student-only. Unenrolled → /onboarding.
 *
 * Defense-in-depth: server actions re-check via requireFaculty /
 * requireAdmin in case the proxy matcher is ever relaxed.
 */
export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const { pathname } = url;
  const me = await getSessionUserFromHeaders(request.headers);

  // --- /admin/** ------------------------------------------------------
  if (pathname.startsWith("/admin")) {
    if (!me) {
      const redirectTo = `${url.pathname}${url.search}`;
      url.pathname = "/sign-in";
      url.search = `?redirect=${encodeURIComponent(redirectTo)}`;
      return NextResponse.redirect(url);
    }
    if (!canAccessAdmin(me.role)) {
      url.pathname = "/";
      url.search = "?forbidden=1";
      return NextResponse.redirect(url);
    }
    // Admin-only sub-paths: block faculty from entering them instead of
    // letting the page-level check do it (keeps the behavior in one place).
    const isAdminOnly = ADMIN_ONLY_PREFIXES.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );
    if (isAdminOnly && !isAdmin(me.role)) {
      url.pathname = "/admin/sessions";
      url.search = "?adminOnly=1";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // --- /onboarding ----------------------------------------------------
  if (pathname === "/onboarding") {
    if (!me) {
      url.pathname = "/sign-in";
      url.search = "?redirect=/onboarding";
      return NextResponse.redirect(url);
    }
    if (me.role !== "student") {
      url.pathname = "/admin/sessions";
      url.search = "";
      return NextResponse.redirect(url);
    }
    const period = await getActivePeriod();
    const enrollment = await getEnrollment(
      me.id,
      period.academicYear,
      period.semester
    );
    if (enrollment) {
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // --- /student/** ----------------------------------------------------
  if (pathname.startsWith("/student")) {
    if (!me) {
      url.pathname = "/sign-in";
      url.search = `?redirect=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
    if (me.role !== "student") {
      url.pathname = "/admin/sessions";
      url.search = "";
      return NextResponse.redirect(url);
    }
    const period = await getActivePeriod();
    const enrollment = await getEnrollment(
      me.id,
      period.academicYear,
      period.semester
    );
    if (!enrollment) {
      url.pathname = "/onboarding";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/onboarding", "/student/:path*"],
};
