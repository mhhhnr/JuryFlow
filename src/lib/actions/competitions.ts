"use server";

/**
 * Server Actions for competition management.
 *
 * Authorization is enforced by RLS — the authenticated user's JWT is used for
 * every query, so organizers can only touch competitions in their own org.
 *
 * AuditLog entries are written on create and update.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { weightsAreValid } from "@/lib/scoring";
import type { DbCompetition, DbCategory, DbJudgingRound, DbRubricCriterion } from "@/types";
import { getAuthDataClient } from "@/lib/data/client";
import { getServerSession } from "@/lib/auth/server";
import { getMyOrganization } from "@/lib/data/organizations";

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const CategoryInput = z.object({
  id: z.number().optional(),
  name: z.string().min(1),
  sort_order: z.number().int(),
});

const RoundInput = z.object({
  id: z.number().optional(),
  name: z.string().min(1),
  round_type: z.enum(["AI_HUMAN_SCREENING", "EXPERT_JUDGING", "FINAL_JUDGING"]),
  sort_order: z.number().int(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
  submission_deadline: z.string().nullable().optional(),
});

const CriterionInput = z.object({
  id: z.number().optional(),
  name: z.string().min(1),
  weight: z.number().positive().max(100),
  sort_order: z.number().int(),
});

const CompetitionFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string(),
  status: z.enum(["DRAFT", "ACTIVE", "JUDGING", "COMPLETED", "ARCHIVED"]),
  submission_open: z.string().nullable().optional(),
  submission_close: z.string().nullable().optional(),
  categories: z.array(CategoryInput),
  rounds: z.array(RoundInput),
  criteria: z.array(CriterionInput),
});

export type CompetitionFormData = z.infer<typeof CompetitionFormSchema>;

export type ActionResult =
  | { ok: true; competitionId: number }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function writeAuditLog(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  orgId: number,
  actorId: string,
  action: string,
  entityId: number,
  payload: Record<string, unknown>,
) {
  await db.from("audit_logs").insert({
    org_id: orgId,
    actor_id: actorId,
    action,
    entity_type: "competition",
    entity_id: entityId,
    payload,
  });
}

// ---------------------------------------------------------------------------
// createCompetition
// ---------------------------------------------------------------------------

export async function createCompetition(
  raw: CompetitionFormData,
): Promise<ActionResult> {
  const parsed = CompetitionFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const form = parsed.data;

  // Validate rubric weights.
  const criteriaAsWeights = form.criteria.map((c) => ({
    name: c.name,
    weight: c.weight,
  }));
  if (form.criteria.length > 0 && !weightsAreValid(criteriaAsWeights)) {
    return { ok: false, error: "Rubric criterion weights must total 100%." };
  }

  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const org = await getMyOrganization();
  if (!org) return { ok: false, error: "No organization found." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  // Insert competition.
  const { data: comp, error: compError } = await db
    .from("competitions")
    .insert({
      org_id: org.id,
      name: form.name,
      description: form.description,
      status: form.status,
      submission_open: form.submission_open ?? null,
      submission_close: form.submission_close ?? null,
      created_by: session.userId,
    })
    .select()
    .single();

  if (compError || !comp) {
    return { ok: false, error: compError?.message ?? "Failed to create competition." };
  }

  const competition = comp as DbCompetition;

  // Insert categories.
  if (form.categories.length > 0) {
    const { error } = await db.from("categories").insert(
      form.categories.map((c, i) => ({
        competition_id: competition.id,
        name: c.name,
        sort_order: i,
      })),
    );
    if (error) return { ok: false, error: `Categories: ${error.message}` };
  }

  // Insert rounds.
  if (form.rounds.length > 0) {
    const { error } = await db.from("judging_rounds").insert(
      form.rounds.map((r, i) => ({
        competition_id: competition.id,
        name: r.name,
        round_type: r.round_type,
        sort_order: i,
        starts_at: r.starts_at ?? null,
        ends_at: r.ends_at ?? null,
        submission_deadline: r.submission_deadline ?? null,
      })),
    );
    if (error) return { ok: false, error: `Rounds: ${error.message}` };
  }

  // Insert rubric + criteria.
  if (form.criteria.length > 0) {
    const { data: rubric, error: rubricError } = await db
      .from("rubrics")
      .insert({
        competition_id: competition.id,
        name: "Default Rubric",
        is_active: true,
      })
      .select()
      .single();

    if (rubricError || !rubric) {
      return { ok: false, error: `Rubric: ${rubricError?.message ?? "unknown"}` };
    }

    const { error: critError } = await db.from("rubric_criteria").insert(
      form.criteria.map((c, i) => ({
        rubric_id: rubric.id,
        name: c.name,
        weight: c.weight,
        sort_order: i,
      })),
    );
    if (critError) return { ok: false, error: `Criteria: ${critError.message}` };
  }

  // Write audit log.
  await writeAuditLog(db, org.id, session.userId, "competition.created", competition.id, {
    name: form.name,
    status: form.status,
  });

  revalidatePath("/organizer/competitions");
  revalidatePath("/organizer/dashboard");

  return { ok: true, competitionId: competition.id };
}

// ---------------------------------------------------------------------------
// updateCompetition
// ---------------------------------------------------------------------------

export async function updateCompetition(
  competitionId: number,
  raw: CompetitionFormData,
): Promise<ActionResult> {
  const parsed = CompetitionFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const form = parsed.data;

  const criteriaAsWeights = form.criteria.map((c) => ({
    name: c.name,
    weight: c.weight,
  }));
  if (form.criteria.length > 0 && !weightsAreValid(criteriaAsWeights)) {
    return { ok: false, error: "Rubric criterion weights must total 100%." };
  }

  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const org = await getMyOrganization();
  if (!org) return { ok: false, error: "No organization found." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  // Update competition row.
  const { error: compError } = await db
    .from("competitions")
    .update({
      name: form.name,
      description: form.description,
      status: form.status,
      submission_open: form.submission_open ?? null,
      submission_close: form.submission_close ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", competitionId);

  if (compError) {
    return { ok: false, error: compError.message };
  }

  // Replace categories: delete existing, insert new.
  await db.from("categories").delete().eq("competition_id", competitionId);
  if (form.categories.length > 0) {
    const { error } = await db.from("categories").insert(
      form.categories.map((c, i) => ({
        competition_id: competitionId,
        name: c.name,
        sort_order: i,
      })),
    );
    if (error) return { ok: false, error: `Categories: ${error.message}` };
  }

  // Replace rounds.
  await db.from("judging_rounds").delete().eq("competition_id", competitionId);
  if (form.rounds.length > 0) {
    const { error } = await db.from("judging_rounds").insert(
      form.rounds.map((r, i) => ({
        competition_id: competitionId,
        name: r.name,
        round_type: r.round_type,
        sort_order: i,
        starts_at: r.starts_at ?? null,
        ends_at: r.ends_at ?? null,
        submission_deadline: r.submission_deadline ?? null,
      })),
    );
    if (error) return { ok: false, error: `Rounds: ${error.message}` };
  }

  // Replace rubric criteria: delete old rubric(s), insert new.
  const { data: oldRubrics } = await db
    .from("rubrics")
    .select("id")
    .eq("competition_id", competitionId);

  if (oldRubrics && (oldRubrics as { id: number }[]).length > 0) {
    for (const r of oldRubrics as { id: number }[]) {
      await db.from("rubric_criteria").delete().eq("rubric_id", r.id);
    }
    await db.from("rubrics").delete().eq("competition_id", competitionId);
  }

  if (form.criteria.length > 0) {
    const { data: rubric, error: rubricError } = await db
      .from("rubrics")
      .insert({
        competition_id: competitionId,
        name: "Default Rubric",
        is_active: true,
      })
      .select()
      .single();

    if (rubricError || !rubric) {
      return { ok: false, error: `Rubric: ${rubricError?.message ?? "unknown"}` };
    }

    const { error: critError } = await db.from("rubric_criteria").insert(
      form.criteria.map((c, i) => ({
        rubric_id: rubric.id,
        name: c.name,
        weight: c.weight,
        sort_order: i,
      })),
    );
    if (critError) return { ok: false, error: `Criteria: ${critError.message}` };
  }

  // Write audit log.
  await writeAuditLog(db, org.id, session.userId, "competition.updated", competitionId, {
    name: form.name,
    status: form.status,
  });

  revalidatePath("/organizer/competitions");
  revalidatePath(`/organizer/competitions/${competitionId}`);
  revalidatePath("/organizer/dashboard");

  return { ok: true, competitionId };
}

// ---------------------------------------------------------------------------
// deleteCategory helper (used by the form when removing individual categories)
// ---------------------------------------------------------------------------

export async function syncCompetitionData(
  competitionId: number,
  categories: { name: string }[],
  rounds: {
    name: string;
    round_type: "AI_HUMAN_SCREENING" | "EXPERT_JUDGING" | "FINAL_JUDGING";
    starts_at?: string | null;
    ends_at?: string | null;
    submission_deadline?: string | null;
  }[],
  criteria: { name: string; weight: number }[],
): Promise<{ ok: boolean; error?: string }> {
  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  if (criteria.length > 0) {
    const weightObjs = criteria.map((c) => ({ name: c.name, weight: c.weight }));
    if (!weightsAreValid(weightObjs)) {
      return { ok: false, error: "Rubric weights must total 100%." };
    }
  }

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  // Categories
  await db.from("categories").delete().eq("competition_id", competitionId);
  if (categories.length > 0) {
    await db.from("categories").insert(
      categories.map((c, i) => ({
        competition_id: competitionId,
        name: c.name,
        sort_order: i,
      })),
    );
  }

  // Rounds
  await db.from("judging_rounds").delete().eq("competition_id", competitionId);
  if (rounds.length > 0) {
    await db.from("judging_rounds").insert(
      rounds.map((r, i) => ({
        competition_id: competitionId,
        name: r.name,
        round_type: r.round_type,
        sort_order: i,
        starts_at: r.starts_at ?? null,
        ends_at: r.ends_at ?? null,
        submission_deadline: r.submission_deadline ?? null,
      })),
    );
  }

  return { ok: true };
}

export type { DbCompetition, DbCategory, DbJudgingRound, DbRubricCriterion };
