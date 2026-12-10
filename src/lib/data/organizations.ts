/**
 * Organization data helpers — server-only.
 */
import type { DbOrganization, DbOrganizationMember } from "@/types";
import { getAuthDataClient } from "./client";

/** Returns the first org the signed-in user is a member of, or null. */
export async function getMyOrganization(): Promise<DbOrganization | null> {
  const db = await getAuthDataClient();
  if (!db) return null;

  // organization_members RLS returns only the caller's memberships.
  const { data: memberships } = await db
    .from("organization_members")
    .select("org_id")
    .limit(1)
    .single();

  if (!memberships) return null;

  const { data: org } = await db
    .from("organizations")
    .select("*")
    .eq("id", memberships.org_id)
    .single();

  return (org as DbOrganization | null) ?? null;
}

/** Returns all memberships for the signed-in user. */
export async function getMyMemberships(): Promise<DbOrganizationMember[]> {
  const db = await getAuthDataClient();
  if (!db) return [];

  const { data } = await db.from("organization_members").select("*");
  return (data as DbOrganizationMember[]) ?? [];
}
