"use server";

/**
 * Server Actions for submission management.
 * RLS enforced — organizers only touch their own org's submissions.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import type { DbSubmission, DbTeam, SubmissionStatus } from "@/types";
import { getAuthDataClient } from "@/lib/data/client";
import { getServerSession } from "@/lib/auth/server";
import { getMyOrganization } from "@/lib/data/organizations";
import {
  nextSubmissionReference,
  getExistingImportedRefs,
} from "@/lib/data/submissions";
import { parseCsv, validateSubmissionCsv, type ValidatedRow } from "@/lib/csv";

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const SubmissionFormSchema = z.object({
  competition_id: z.number().int().positive(),
  team_name: z.string().min(1, "Team name is required"),
  category_id: z.number().int().positive().nullable().optional(),
  title: z.string().min(1, "Title is required"),
  description: z.string().default(""),
  status: z.enum(["DRAFT", "SUBMITTED", "WITHDRAWN", "DISQUALIFIED"]).default("SUBMITTED"),
  problem_statement: z.string().default(""),
  solution_description: z.string().default(""),
  github_url: z.string().default(""),
  live_demo_url: z.string().default(""),
  demo_video_url: z.string().default(""),
  article_url: z.string().default(""),
  imported_reference: z.string().default(""),
});

export type SubmissionFormData = z.infer<typeof SubmissionFormSchema>;

export type SubmissionActionResult =
  | { ok: true; submissionId: number }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Finds or creates a team by name within a competition. Returns team id. */
async function ensureTeam(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  competitionId: number,
  teamName: string,
): Promise<number | null> {
  const { data: existing } = await db
    .from("teams")
    .select("id")
    .eq("competition_id", competitionId)
    .eq("name", teamName)
    .single();

  if (existing) return (existing as DbTeam).id;

  const { data: created, error } = await db
    .from("teams")
    .insert({ competition_id: competitionId, name: teamName })
    .select("id")
    .single();

  if (error || !created) return null;
  return (created as { id: number }).id;
}

// ---------------------------------------------------------------------------
// createSubmission
// ---------------------------------------------------------------------------

export async function createSubmission(
  raw: SubmissionFormData,
): Promise<SubmissionActionResult> {
  const parsed = SubmissionFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const form = parsed.data;

  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  const teamId = await ensureTeam(db, form.competition_id, form.team_name);
  if (!teamId) return { ok: false, error: "Could not create or find team." };

  const reference = await nextSubmissionReference(form.competition_id);

  const { data: sub, error } = await db
    .from("submissions")
    .insert({
      competition_id: form.competition_id,
      team_id: teamId,
      category_id: form.category_id ?? null,
      reference,
      title: form.title,
      description: form.description,
      status: form.status,
      submitted_at: form.status === "SUBMITTED" ? new Date().toISOString() : null,
      problem_statement: form.problem_statement,
      solution_description: form.solution_description,
      github_url: form.github_url,
      live_demo_url: form.live_demo_url,
      demo_video_url: form.demo_video_url,
      article_url: form.article_url,
      imported_reference: form.imported_reference,
    })
    .select()
    .single();

  if (error || !sub) {
    return { ok: false, error: error?.message ?? "Failed to create submission." };
  }

  revalidatePath("/organizer/submissions");
  revalidatePath("/organizer/dashboard");

  return { ok: true, submissionId: (sub as DbSubmission).id };
}

// ---------------------------------------------------------------------------
// updateSubmission
// ---------------------------------------------------------------------------

export async function updateSubmission(
  submissionId: number,
  raw: SubmissionFormData,
): Promise<SubmissionActionResult> {
  const parsed = SubmissionFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const form = parsed.data;

  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  const teamId = await ensureTeam(db, form.competition_id, form.team_name);
  if (!teamId) return { ok: false, error: "Could not create or find team." };

  const { error } = await db
    .from("submissions")
    .update({
      team_id: teamId,
      category_id: form.category_id ?? null,
      title: form.title,
      description: form.description,
      status: form.status,
      submitted_at: form.status === "SUBMITTED" ? new Date().toISOString() : null,
      problem_statement: form.problem_statement,
      solution_description: form.solution_description,
      github_url: form.github_url,
      live_demo_url: form.live_demo_url,
      demo_video_url: form.demo_video_url,
      article_url: form.article_url,
      imported_reference: form.imported_reference,
      updated_at: new Date().toISOString(),
    })
    .eq("id", submissionId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/organizer/submissions");

  return { ok: true, submissionId };
}

// ---------------------------------------------------------------------------
// validateCsvForImport  (called from client to get preview rows)
// ---------------------------------------------------------------------------

export type CsvPreviewResult =
  | { ok: true; rows: ValidatedRow[]; categoryNames: string[] }
  | { ok: false; error: string };

export async function validateCsvForImport(
  competitionId: number,
  csvText: string,
): Promise<CsvPreviewResult> {
  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  // Load competition categories.
  const { data: cats } = await db
    .from("categories")
    .select("name")
    .eq("competition_id", competitionId);
  const categoryNames = (cats as { name: string }[] | null)?.map((c) => c.name) ?? [];

  // Load existing imported_references.
  const existingRefs = await getExistingImportedRefs(competitionId);

  const rows = parseCsv(csvText);
  if (rows.length === 0) {
    return { ok: false, error: "The file has no data rows." };
  }

  const validated = validateSubmissionCsv(rows, categoryNames, existingRefs);
  return { ok: true, rows: validated, categoryNames };
}

// ---------------------------------------------------------------------------
// importSubmissions  (only imports rows with status "ok")
// ---------------------------------------------------------------------------

export type ImportResult =
  | { ok: true; imported: number; skipped: number }
  | { ok: false; error: string };

export async function importSubmissions(
  competitionId: number,
  validatedRows: ValidatedRow[],
): Promise<ImportResult> {
  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const org = await getMyOrganization();
  if (!org) return { ok: false, error: "No organization found." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  // Load categories for name→id lookup.
  const { data: cats } = await db
    .from("categories")
    .select("id,name")
    .eq("competition_id", competitionId);
  const catByName = new Map(
    (cats as { id: number; name: string }[] | null)?.map((c) => [
      c.name.toLowerCase(),
      c.id,
    ]) ?? [],
  );

  const okRows = validatedRows.filter((r) => r.status === "ok");
  const skipped = validatedRows.length - okRows.length;
  let imported = 0;

  for (const { row } of okRows) {
    const teamId = await ensureTeam(db, competitionId, row.team_name);
    if (!teamId) continue;

    const categoryId = catByName.get(row.category.toLowerCase()) ?? null;
    const reference = await nextSubmissionReference(competitionId);

    const { error } = await db.from("submissions").insert({
      competition_id: competitionId,
      team_id: teamId,
      category_id: categoryId,
      reference,
      title: row.title,
      description: row.description,
      status: "SUBMITTED" as SubmissionStatus,
      submitted_at: new Date().toISOString(),
      problem_statement: row.problem_statement,
      solution_description: row.solution_description,
      github_url: row.github_url,
      live_demo_url: row.live_demo_url,
      demo_video_url: row.demo_video_url,
      article_url: row.article_url,
      imported_reference: row.imported_reference,
    });

    if (!error) imported++;
  }

  // Single audit log entry for the whole import.
  await db.from("audit_logs").insert({
    org_id: org.id,
    actor_id: session.userId,
    action: "submission.csv_import",
    entity_type: "competition",
    entity_id: competitionId,
    payload: { imported, skipped, total: validatedRows.length },
  });

  revalidatePath("/organizer/submissions");
  revalidatePath("/organizer/dashboard");

  return { ok: true, imported, skipped };
}
