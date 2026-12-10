/**
 * Browser-side Amplify backend client singleton.
 *
 * Uses sessionStore: 'cookie' so the Next.js middleware (createServerAuth)
 * can read the session on the server side. The backend is on a different host
 * than the page, so this is token mode; 'cookie' stores the token in a
 * first-party cookie on the app's own host instead of localStorage.
 */
import { createClient } from "@aws-amplifygen3/backend-client-js";

// These are inlined at build time by Next.js from environment variables.
// AMPLIFY_BACKEND_* are injected automatically by Amplify deployments.
const backendUrl = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL!;
const publishableKey = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY!;

export const backend = createClient(backendUrl, publishableKey, {
  auth: { sessionStore: "cookie" },
});
