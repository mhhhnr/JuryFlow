// This page reads live data from the database on every request.
export const instant = false;

import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/dashboard/StatCard";
import { getMyOrganization } from "@/lib/data/organizations";
import { getDashboardCounts } from "@/lib/data/competitions";

export default async function OrganizerDashboardPage() {
  const org = await getMyOrganization();

  const counts = org
    ? await getDashboardCounts(org.id)
    : { activeCompetitions: 0, totalSubmissions: 0, totalJudges: 0 };

  return (
    <>
      <PageHeader
        title="Overview"
        description="Your competitions, judging progress and upcoming deadlines."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Active competitions" value={counts.activeCompetitions} />
        <StatCard label="Total submissions" value={counts.totalSubmissions} />
        <StatCard label="Total judges" value={counts.totalJudges} />
        <StatCard label="Reviews completed" value="—" hint="Available once judging begins" />
        <StatCard label="Reviews pending" value="—" hint="Available once judging begins" />
        <StatCard label="Overall progress" value="—" hint="Available once judging begins" />
      </div>
      {!org && (
        <p className="mt-6 text-sm text-amber-600">
          Your account is not linked to an organization. Ask your Super Admin to
          add you as an organization member.
        </p>
      )}
    </>
  );
}
