import WorkspaceShell from "@/components/layout/WorkspaceShell";
import { judgeNav } from "@/components/layout/nav-items";

export default function JudgeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspaceShell workspaceLabel="Judge workspace" items={judgeNav}>
      {children}
    </WorkspaceShell>
  );
}
