import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/dashboard/StatCard";

// Phase 1: layout with empty values.
// In Phase 2 these numbers are calculated from the database, never hard-coded.
export default function OrganizerDashboardPage() {
  return (
    <>
      <PageHeader
        title="Overview"
        description="Your competitions, judging progress and upcoming deadlines."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Active competitions" value="—" />
        <StatCard label="Total submissions" value="—" />
        <StatCard label="Total judges" value="—" />
        <StatCard label="Reviews completed" value="—" />
        <StatCard label="Reviews pending" value="—" />
        <StatCard label="Overall progress" value="—" />
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Values appear once a competition and its data exist. Charts for
        submission volume, round progress and judge workload come next.
      </p>
    </>
  );
}
