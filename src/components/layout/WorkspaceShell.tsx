import Sidebar from "./Sidebar";
import type { NavItem } from "./nav-items";

type WorkspaceShellProps = {
  workspaceLabel: string;
  items: NavItem[];
  children: React.ReactNode;
};

// Page frame shared by the organizer and judge workspaces:
// quiet sidebar on the left, generous white space on the right.
export default function WorkspaceShell({
  workspaceLabel,
  items,
  children,
}: WorkspaceShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface md:flex-row">
      <Sidebar workspaceLabel={workspaceLabel} items={items} />
      <main className="min-w-0 flex-1 px-5 py-8 md:px-12 md:py-12">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
