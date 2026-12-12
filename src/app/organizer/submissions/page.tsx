// This page reads live data on every request.
export const instant = false;

import { listCompetitions, getCompetitionCategories } from "@/lib/data/competitions";
import { listSubmissions } from "@/lib/data/submissions";
import { toPositiveInt } from "@/lib/data/search";
import PageHeader from "@/components/layout/PageHeader";
import SubmissionsShell from "./SubmissionsShell";
import type { SubmissionStatus } from "@/types";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUSES: SubmissionStatus[] = ["DRAFT", "SUBMITTED", "WITHDRAWN", "DISQUALIFIED"];

export default async function SubmissionsPage({ searchParams }: Props) {
  const sp = await searchParams;

  const competitions = await listCompetitions();

  const compId = toPositiveInt(sp["comp"]) ?? competitions[0]?.id ?? null;

  const categories = compId ? await getCompetitionCategories(compId) : [];

  const page = toPositiveInt(sp["page"]) ?? 1;
  const search = typeof sp["q"] === "string" ? sp["q"].slice(0, 80) : "";
  const categoryId = toPositiveInt(sp["cat"]);
  const rawStatus = typeof sp["status"] === "string" ? sp["status"] : null;
  const status = STATUSES.includes(rawStatus as SubmissionStatus)
    ? (rawStatus as SubmissionStatus)
    : null;

  const submissionPage = compId
    ? await listSubmissions({
        competitionId: compId,
        page,
        search: search || undefined,
        categoryId,
        status,
      })
    : { rows: [], total: 0, page: 1, pageCount: 0 };

  return (
    <>
      <PageHeader
        title="Submissions"
        description="Import, search and manage project submissions."
      />
      <SubmissionsShell
        competitions={competitions}
        selectedCompetitionId={compId}
        categories={categories}
        submissionPage={submissionPage}
        initialSearch={search}
        initialCategoryId={categoryId}
        initialStatus={status}
      />
    </>
  );
}
