/**
 * Server-side authenticated data client.
 *
 * Uses the signed-in user's JWT so that RLS policies apply — the query
 * only returns rows the authenticated user is allowed to see.
 *
 * Call this from React Server Components, Route Handlers, and Server Actions.
 * Never import this in browser ("use client") code.
 */
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { getServerSession } from "@/lib/auth/server";

export async function getAuthDataClient() {
  const session = await getServerSession();
  if (!session) return null;

  const jwt = session.accessToken;
  return createClient(
    process.env.AMPLIFY_BACKEND_URL!,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
    { webTokenProvider: () => jwt },
  );
}
