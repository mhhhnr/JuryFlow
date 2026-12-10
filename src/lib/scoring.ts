import type { Criterion } from "@/types";

// The default rubric for an Amplify-style competition: four criteria at 25% each.
export const DEFAULT_RUBRIC: Criterion[] = [
  { name: "Technical innovation and originality", weight: 25 },
  { name: "Craft and execution", weight: 25 },
  { name: "Usefulness and impact", weight: 25 },
  { name: "Creativity and storytelling", weight: 25 },
];

// Rubric weights must add up to exactly 100%.
export function weightsAreValid(criteria: Criterion[]): boolean {
  const total = criteria.reduce((sum, c) => sum + c.weight, 0);
  return Math.abs(total - 100) < 0.0001;
}

// Weighted score out of 10.
// Each criterion adds (weight / 100) * score.
// Example: scores 9, 8, 7, 9 with 25% each give 8.25.
export function weightedScore(
  criteria: Criterion[],
  scores: number[]
): number {
  if (criteria.length !== scores.length) {
    throw new Error("Every criterion needs exactly one score.");
  }
  if (!weightsAreValid(criteria)) {
    throw new Error("Criterion weights must add up to 100%.");
  }

  let total = 0;
  for (let i = 0; i < criteria.length; i++) {
    const score = scores[i];
    if (score < 1 || score > 10) {
      throw new Error("Scores must be between 1 and 10.");
    }
    total += (criteria[i].weight / 100) * score;
  }

  // Round to 2 decimal places to avoid floating point noise.
  return Math.round(total * 100) / 100;
}
