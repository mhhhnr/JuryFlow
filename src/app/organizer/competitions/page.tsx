// This page reads live data from the database on every request.
export const instant = false;

import { listCompetitions } from "@/lib/data/competitions";
import { getMyOrganization } from "@/lib/data/organizations";
import PageHeader from "@/components/layout/PageHeader";
import CompetitionsList from "./CompetitionsList";

export default async function CompetitionsPage() {
  const [competitions, org] = await Promise.all([
    listCompetitions(),
    getMyOrganization(),
  ]);

  return (
    <>
      <PageHeader
        title="Competitions"
        description="Create and manage competitions, categories, rounds and rubrics."
      />
      {!org && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Your account is not linked to an organization yet. Ask your Super Admin
          to add you as an organization member.
        </div>
      )}
      {org && <CompetitionsList competitions={competitions} />}
    </>
  );
}
