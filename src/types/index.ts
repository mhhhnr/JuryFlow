// Shared types for JuryFlow.

// MVP roles from the blueprint: Super Admin, Organizer, Judge.
export type Role = "SUPER_ADMIN" | "ORGANIZER" | "JUDGE";

export type CompetitionStatus =
  | "DRAFT"
  | "ACTIVE"
  | "JUDGING"
  | "COMPLETED"
  | "ARCHIVED";

export type RoundType =
  | "AI_HUMAN_SCREENING"
  | "EXPERT_JUDGING"
  | "FINAL_JUDGING";

export type EvaluationStatus = "DRAFT" | "SUBMITTED" | "REOPENED";

// One rubric criterion. Weight is a percentage (25 means 25%).
export type Criterion = {
  name: string;
  weight: number;
};

// One judge score for one criterion, on a 1 to 10 scale.
export type CriterionScore = {
  criterionName: string;
  score: number;
};

// ---------------------------------------------------------------------------
// Database row types (mirror public schema columns)
// ---------------------------------------------------------------------------

export type DbOrganization = {
  id: number;
  name: string;
  slug: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type DbOrganizationMember = {
  id: number;
  org_id: number;
  user_id: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  created_at: string;
};

export type DbCompetition = {
  id: number;
  org_id: number;
  name: string;
  description: string;
  status: CompetitionStatus;
  submission_open: string | null;
  submission_close: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type DbCategory = {
  id: number;
  competition_id: number;
  name: string;
  sort_order: number;
  created_at: string;
};

export type DbJudgingRound = {
  id: number;
  competition_id: number;
  name: string;
  round_type: RoundType;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
  submission_deadline: string | null;
  created_at: string;
  updated_at: string;
};

export type DbRubric = {
  id: number;
  competition_id: number;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type DbRubricCriterion = {
  id: number;
  rubric_id: number;
  name: string;
  weight: number;
  sort_order: number;
  created_at: string;
};

export type DbTeam = {
  id: number;
  competition_id: number;
  name: string;
  created_at: string;
};

export type DbTeamMember = {
  id: number;
  team_id: number;
  name: string;
  email: string | null;
  role: string;
  created_at: string;
};

export type SubmissionStatus = "DRAFT" | "SUBMITTED" | "WITHDRAWN" | "DISQUALIFIED";

export type DbSubmission = {
  id: number;
  competition_id: number;
  team_id: number | null;
  category_id: number | null;
  reference: string;
  title: string;
  description: string;
  status: SubmissionStatus;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  // Extended columns (added in migration 20261210190000)
  problem_statement: string;
  solution_description: string;
  github_url: string;
  live_demo_url: string;
  demo_video_url: string;
  article_url: string;
  imported_reference: string;
};

export type DbAuditLog = {
  id: number;
  org_id: number | null;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  payload: Record<string, unknown>;
  created_at: string;
};
