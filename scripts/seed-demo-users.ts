/**
 * Seed script: creates demo users for local development and the preview environment.
 *
 * Demo accounts (all passwords: Demo1234!):
 *   organizer@demo.juryflow.com  — ORGANIZER
 *   judge1@demo.juryflow.com     — JUDGE
 *   judge2@demo.juryflow.com     — JUDGE
 *
 * Usage:
 *   # Against the local stack (must be running: aws amplifygen3 local run)
 *   npx tsx scripts/seed-demo-users.ts
 *
 *   # Against the deployed preview environment
 *   AMPLIFY_ENV=preview npx tsx scripts/seed-demo-users.ts
 *
 * The script is idempotent: it skips a user if the email already exists.
 * Never run against production — this creates demo accounts with known passwords.
 */

import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const DEMO_PASSWORD = "Demo1234!";
const env = process.env.AMPLIFY_ENV; // undefined = local stack
const isLocal = !env;

function getBackendUrl(): string {
  if (process.env.AMPLIFY_BACKEND_URL) return process.env.AMPLIFY_BACKEND_URL;
  if (isLocal) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const local = require("../amplify.local.json") as { endpoint: string };
    return local.endpoint;
  }
  throw new Error(
    "Set AMPLIFY_BACKEND_URL or run against the local stack (omit AMPLIFY_ENV).",
  );
}

// ---------------------------------------------------------------------------
// Demo users
// ---------------------------------------------------------------------------

type DemoUser = {
  email: string;
  name: string;
  role: "ORGANIZER" | "JUDGE";
};

const DEMO_USERS: DemoUser[] = [
  {
    email: "organizer@demo.juryflow.com",
    name: "Demo Organizer",
    role: "ORGANIZER",
  },
  { email: "judge1@demo.juryflow.com", name: "Demo Judge 1", role: "JUDGE" },
  { email: "judge2@demo.juryflow.com", name: "Demo Judge 2", role: "JUDGE" },
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log(
    `\nSeeding demo users (${isLocal ? "local stack" : `env: ${env}`})…\n`,
  );
  console.warn(
    "⚠  DEMO DATA — these accounts use a known password. Never seed against production.\n",
  );

  if (env === "production") {
    console.error("Refusing to seed demo data into production.");
    process.exit(1);
  }

  const backendUrl = getBackendUrl();

  // Admin auth client — creates users server-side, no sign-up required.
  const adminAuth = createServerAdmin({ baseUrl: `${backendUrl}/auth` });

  // Service-role data client to upsert user_roles rows (bypasses RLS).
  // Uses the ambient AWS credential chain (env vars, ~/.aws/credentials, IMDS, etc.)
  // On the local stack the SDK auto-detects the loopback and uses placeholder SigV4.
  const dataClient = createClient(backendUrl, {
    awsCredentialsProvider: fromNodeProviderChain(),
  });

  for (const user of DEMO_USERS) {
    console.log(`Processing ${user.email}…`);

    // Try to find the user first (idempotency).
    let userId: string | null = null;
    const { data: existing } = await adminAuth.listUsers({
      search: { field: "email", value: user.email },
    });
    const match = existing?.users?.find(
      (u: { email?: string }) => u.email === user.email,
    );

    if (match) {
      userId = match.id as string;
      console.log(`  ↩  ${user.email} already exists (${userId})`);
    } else {
      // Create the user via the admin SDK (no verification email sent).
      const { data: created, error } = await adminAuth.createUser({
        email: user.email,
        password: DEMO_PASSWORD,
        name: user.name,
      });
      if (error || !created) {
        console.error(
          `  ✗  Failed to create ${user.email}:`,
          error?.message ?? "unknown error",
        );
        continue;
      }
      userId = created.user?.id ?? null;
      if (!userId) {
        console.error(`  ✗  createUser returned no id for ${user.email}`);
        continue;
      }
      console.log(`  ✓  Created ${user.email} (${userId})`);
    }

    // Upsert the role row.
    const { error: roleError } = await dataClient
      .from("user_roles")
      .upsert({ user_id: userId, role: user.role }, { onConflict: "user_id" });

    if (roleError) {
      console.error(
        `  ✗  Failed to set role for ${user.email}:`,
        roleError.message,
      );
    } else {
      console.log(`  ✓  Role set: ${user.role}`);
    }
  }

  console.log("\nDone. Demo logins:");
  console.log(
    `  organizer@demo.juryflow.com  /  ${DEMO_PASSWORD}  →  /organizer/dashboard`,
  );
  console.log(
    `  judge1@demo.juryflow.com     /  ${DEMO_PASSWORD}  →  /judge/dashboard`,
  );
  console.log(
    `  judge2@demo.juryflow.com     /  ${DEMO_PASSWORD}  →  /judge/dashboard`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
