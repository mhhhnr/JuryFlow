import { NextResponse } from "next/server";
import { getSessionWithRole } from "@/lib/auth/server";

/**
 * GET /api/auth/session-role
 *
 * Returns the signed-in user's role from the user_roles table.
 * Also sets the juryflow_role cookie so the middleware can guard routes
 * without a DB round-trip on every navigation.
 */
export async function GET() {
  const session = await getSessionWithRole();

  if (!session) {
    return NextResponse.json({ role: null }, { status: 401 });
  }

  const response = NextResponse.json({ role: session.role });

  // Write the role into a cookie for the middleware.
  // HttpOnly so JS can't tamper with it; SameSite=Lax is fine for a nav guard.
  response.cookies.set("juryflow_role", session.role, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days, matches session lifetime
  });

  return response;
}

/**
 * DELETE /api/auth/session-role
 *
 * Called by the sign-out action to clear the role cookie.
 */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set("juryflow_role", "", {
    maxAge: 0,
    path: "/",
  });
  return response;
}
