import Sidebar from "./Sidebar";
import type { NavItem } from "./nav-items";

type WorkspaceShellProps = {
  workspaceLabel: string;
  items: NavItem[];
  children: React.ReactNode;
};

// Page frame shared by the organizer and judge workspaces:
// navy sidebar on the left, light content area on the right.
export default function WorkspaceShell({
  workspaceLabel,
  items,
  children,
}: WorkspaceShellProps) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar workspaceLabel={workspaceLabel} items={items} />
      <main className="flex-1 bg-surface p-4 md:p-8">{children}</main>
    </div>
  );
}
