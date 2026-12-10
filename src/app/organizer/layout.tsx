import WorkspaceShell from "@/components/layout/WorkspaceShell";
import { organizerNav } from "@/components/layout/nav-items";

export default function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspaceShell workspaceLabel="Organizer workspace" items={organizerNav}>
      {children}
    </WorkspaceShell>
  );
}
