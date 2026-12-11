// This page reads live data on every request.
export const instant = false;

import { listCompetitions, getCompetitionCategories } from "@/lib/data/competitions";
import { listSubmissions } from "@/lib/data/submissions";
import PageHeader from "@/components/layout/PageHeader";
import SubmissionsShell from "./SubmissionsShell";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SubmissionsPage({ searchParams }: Props) {
  const sp = await searchParams;

  const competitions = await listCompetitions();

  const compId = sp["comp"] ? Number(sp["comp"]) : (competitions[0]?.id ?? null);

  const categories = compId ? await getCompetitionCategories(compId) : [];

  const page = sp["page"] ? Math.max(1, Number(sp["page"])) : 1;
  const search = typeof sp["q"] === "string" ? sp["q"] : "";
  const categoryId = sp["cat"] ? Number(sp["cat"]) : null;
  const status = typeof sp["status"] === "string" ? sp["status"] : null;

  const submissionPage =
    compId
      ? await listSubmissions({
          competitionId: compId,
          page,
          search: search || undefined,
          categoryId: categoryId || null,
          status: (status as import("@/types").SubmissionStatus) || null,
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
