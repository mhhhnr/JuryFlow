import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/dashboard/StatCard";

// Phase 1: layout with empty values.
// In Phase 3 these come from the judge's real assignments.
export default function JudgeDashboardPage() {
  return (
    <>
      <PageHeader
        title="My Dashboard"
        description="Your assigned projects, pending evaluations and deadlines."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Assigned projects" value="—" />
        <StatCard label="Completed reviews" value="—" />
        <StatCard label="Pending reviews" value="—" />
        <StatCard label="Completion" value="—" />
      </div>
      <p className="mt-6 text-sm text-slate-500">
        You will only ever see projects assigned to you.
      </p>
    </>
  );
}
