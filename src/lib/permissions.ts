import type { Role } from "@/types";

// What each role is allowed to do (from the blueprint's authorization table).
// IMPORTANT: this is only for showing or hiding things in the UI.
// Real enforcement must happen on the backend with Amplify authorization rules.

export type Action =
  | "competition:create"
  | "submission:import"
  | "judge:invite"
  | "assignment:create"
  | "submission:viewAll"
  | "submission:viewAssigned"
  | "evaluation:submit"
  | "note:viewOwn"
  | "evaluation:viewAll"
  | "results:publish";

const permissions: Record<Role, Action[]> = {
  SUPER_ADMIN: [
    "competition:create",
    "submission:import",
    "judge:invite",
    "assignment:create",
    "submission:viewAll",
    "submission:viewAssigned",
    "evaluation:viewAll",
    "results:publish",
  ],
  ORGANIZER: [
    "competition:create",
    "submission:import",
    "judge:invite",
    "assignment:create",
    "submission:viewAll",
    "submission:viewAssigned",
    "evaluation:viewAll",
    "results:publish",
  ],
  JUDGE: ["submission:viewAssigned", "evaluation:submit", "note:viewOwn"],
};

export function can(role: Role, action: Action): boolean {
  return permissions[role].includes(action);
}
