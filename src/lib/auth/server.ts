/**
 * Server-side auth helpers (RSC / Route Handlers / middleware).
 *
 * createServerAuth reads the session cookie set by the browser client
 * (sessionStore: 'cookie') and validates it with the backend.
 */
import { cookies } from "next/headers";
import {
  createServerAuth,
  createServerAdmin,
} from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import type { Role } from "@/types";

function backendUrl() {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) throw new Error("AMPLIFY_BACKEND_URL is not set");
  return url;
}

function publishableKey() {
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!key) throw new Error("AMPLIFY_BACKEND_PUBLISHABLE_KEY is not set");
  return key;
}

export async function getServerAuth() {
  return createServerAuth({
    baseUrl: `${backendUrl()}/auth`,
    publishableKey: publishableKey(),
    cookies: await cookies(),
  });
}

/**
 * Returns the raw session (user id, email, JWT), or null if not signed in.
 */
export async function getServerSession(): Promise<{
  userId: string;
  email: string;
  accessToken: string;
} | null> {
  const auth = await getServerAuth();
  const { data } = await auth.getSession();
  if (!data?.session) return null;
  return {
    userId: data.session.user.id,
    email: data.session.user.email ?? "",
    accessToken: data.session.access_token,
  };
}

/**
 * Returns the signed-in user and their role from the user_roles table.
 * Uses the user's own JWT so the RLS policy (select own row) applies.
 * Returns null when not signed in or no role row exists.
 */
export async function getSessionWithRole(): Promise<{
  userId: string;
  email: string;
  role: Role;
} | null> {
  const session = await getServerSession();
  if (!session) return null;

  // Authenticated client: sends the user's JWT, RLS policy grants access to own row.
  const jwt = session.accessToken;
  const client = createClient(backendUrl(), publishableKey(), {
    webTokenProvider: () => jwt,
  });

  const { data } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", session.userId)
    .single();

  if (!data) return null;

  return {
    userId: session.userId,
    email: session.email,
    role: data.role as Role,
  };
}

/**
 * Server admin auth client — for creating users (seed / invite).
 * Server-only, never use in browser code.
 */
export function getAdminAuth() {
  return createServerAdmin({ baseUrl: `${backendUrl()}/auth` });
}
