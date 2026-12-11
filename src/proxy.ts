/**
 * Route guard (Next.js 16 "proxy" convention, formerly "middleware").
 *
 * - Someone without a role cookie is sent to /login.
 * - Judges visiting /organizer/* are sent to /judge/dashboard.
 * - Organizers and super admins visiting /judge/* are sent to /organizer/dashboard.
 *
 * The juryflow_role cookie is written only by /api/auth/session-role, after that
 * route has checked the real session on the server and read the role from the
 * database. This guard only decides which screen to show. Real protection of
 * data comes from the database row level security rules, which never read this
 * cookie.
 *
 * /api/auth/* stays public: the login form calls it right after sign-in, before
 * the role cookie exists. Redirecting it to /login was what made sign-in hang.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ROLES = ["SUPER_ADMIN", "ORGANIZER", "JUDGE"];
const PUBLIC_PATHS = ["/login", "/api/auth"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  const role = request.cookies.get("juryflow_role")?.value ?? "";

  // No valid role cookie: go to the login page.
  if (!ROLES.includes(role)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (role === "JUDGE" && pathname.startsWith("/organizer")) {
    const url = request.nextUrl.clone();
    url.pathname = "/judge/dashboard";
    return NextResponse.redirect(url);
  }

  if (role !== "JUDGE" && pathname.startsWith("/judge")) {
    const url = request.nextUrl.clone();
    url.pathname = "/organizer/dashboard";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except Next.js internals and static images
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
