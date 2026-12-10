// Icons are referenced by name (a plain string) because this data is passed
// from server layouts to the client Sidebar. The Sidebar maps names to icons.
export type IconName =
  | "dashboard"
  | "competitions"
  | "teams"
  | "submissions"
  | "judges"
  | "evaluations"
  | "analytics"
  | "settings"
  | "projects"
  | "progress";

export type NavItem = {
  label: string;
  href: string;
  icon: IconName;
};

// Organizer workspace navigation
export const organizerNav: NavItem[] = [
  { label: "Overview", href: "/organizer/dashboard", icon: "dashboard" },
  { label: "Competitions", href: "/organizer/competitions", icon: "competitions" },
  { label: "Participants & Teams", href: "/organizer/teams", icon: "teams" },
  { label: "Submissions", href: "/organizer/submissions", icon: "submissions" },
  { label: "Judges & Assignments", href: "/organizer/judges", icon: "judges" },
  {
    label: "Evaluation Management",
    href: "/organizer/evaluations",
    icon: "evaluations",
  },
  { label: "Analytics & Results", href: "/organizer/analytics", icon: "analytics" },
  { label: "Settings", href: "/organizer/settings", icon: "settings" },
];

// Judge workspace navigation
export const judgeNav: NavItem[] = [
  { label: "My Dashboard", href: "/judge/dashboard", icon: "dashboard" },
  { label: "Assigned Projects", href: "/judge/assignments", icon: "projects" },
  { label: "Project Reviews", href: "/judge/reviews", icon: "evaluations" },
  { label: "My Evaluations", href: "/judge/evaluations", icon: "submissions" },
  { label: "My Progress", href: "/judge/progress", icon: "progress" },
];
