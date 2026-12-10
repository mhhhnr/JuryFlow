// Shared types for JuryFlow.

// MVP roles from the blueprint: Super Admin, Organizer, Judge.
export type Role = "SUPER_ADMIN" | "ORGANIZER" | "JUDGE";

export type CompetitionStatus =
  | "DRAFT"
  | "ACTIVE"
  | "JUDGING"
  | "COMPLETED"
  | "ARCHIVED";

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
