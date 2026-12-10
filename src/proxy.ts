/**
 * Route protection proxy (Next.js 16 "proxy" convention, formerly "middleware").
 *
 * - Anyone not signed in is redirected to /login.
 * - Judges visiting /organizer/* are redirected to /judge/dashboard.
 * - Organizers/Super Admins visiting /judge/* are redirected to /organizer/dashboard.
 *
 * Session detection: checks for the auth-js session cookie by name without
 * importing any server-only/Node.js modules, keeping this Edge-compatible.
 *
 * Role routing: reads the juryflow_role cookie set by /api/auth/session-role
 * at sign-in time.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Cookie names used by @aws-amplifygen3/auth-js (all three variants are checked).
const SESSION_COOKIE_NAMES = [
  "__Host-amplifygen3.session_token",
  "__Secure-amplifygen3.session_token",
  "amplifygen3.session_token",
];

function hasSession(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name));
}

const PUBLIC_PATHS = ["/login"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths through without any auth check.
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // No session → redirect to /login.
  if (!hasSession(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Role-based path guard: read the role cookie set at sign-in.
  const roleCookie = request.cookies.get("juryflow_role")?.value;

  if (roleCookie === "JUDGE" && pathname.startsWith("/organizer")) {
    const url = request.nextUrl.clone();
    url.pathname = "/judge/dashboard";
    return NextResponse.redirect(url);
  }

  if (
    (roleCookie === "ORGANIZER" || roleCookie === "SUPER_ADMIN") &&
    pathname.startsWith("/judge")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/organizer/dashboard";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all paths except Next.js internals and static assets.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
