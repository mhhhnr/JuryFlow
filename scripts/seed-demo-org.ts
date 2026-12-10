/**
 * Seeds a demo Organization and links the demo organizer user to it.
 * Run after seed-demo-users.ts.
 *
 * Usage:
 *   AMPLIFY_ENV=preview npx tsx scripts/seed-demo-org.ts
 */

import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

const ORGANIZER_ID = "HP6yz9QRn363kUEvIBsPrN2TOlxE2E84";

async function main() {
  const backendUrl = process.env.AMPLIFY_BACKEND_URL;
  if (!backendUrl) throw new Error("AMPLIFY_BACKEND_URL is not set");

  const env = process.env.AMPLIFY_ENV;
  if (env === "production") {
    console.error("Refusing to seed demo data into production.");
    process.exit(1);
  }

  console.log("\nSeeding demo organization…\n");

  // Service-role data client
  const db = createClient(backendUrl, {
    awsCredentialsProvider: fromNodeProviderChain(),
  });

  // Check if org already exists
  const { data: existing } = await db
    .from("organizations")
    .select("id, name")
    .eq("slug", "demo-org")
    .single();

  let orgId: number;

  if (existing) {
    orgId = (existing as { id: number }).id;
    console.log(`  ↩  Organization already exists (id=${orgId})`);
  } else {
    const { data: org, error } = await db
      .from("organizations")
      .insert({
        name: "Demo Organization",
        slug: "demo-org",
        created_by: ORGANIZER_ID,
      })
      .select()
      .single();

    if (error || !org) {
      console.error("Failed to create org:", error?.message);
      process.exit(1);
    }

    orgId = (org as { id: number }).id;
    console.log(`  ✓  Created organization (id=${orgId})`);
  }

  // Check if member row exists
  const { data: existingMember } = await db
    .from("organization_members")
    .select("id")
    .eq("org_id", orgId)
    .eq("user_id", ORGANIZER_ID)
    .single();

  if (existingMember) {
    console.log("  ↩  Organizer already a member");
  } else {
    const { error } = await db.from("organization_members").insert({
      org_id: orgId,
      user_id: ORGANIZER_ID,
      role: "OWNER",
    });

    if (error) {
      console.error("Failed to add member:", error.message);
      process.exit(1);
    }
    console.log("  ✓  Organizer added as OWNER");
  }

  console.log("\nDone. Demo organizer can now log in and create competitions.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
