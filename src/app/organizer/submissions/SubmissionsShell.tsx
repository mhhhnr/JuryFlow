"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Upload } from "lucide-react";
import type { DbCompetition, DbCategory, DbSubmission, SubmissionStatus } from "@/types";
import type { SubmissionPage } from "@/lib/data/submissions";
import SubmissionsTable from "./SubmissionsTable";
import SubmissionForm from "./SubmissionForm";
import CsvImport from "./CsvImport";

type Props = {
  competitions: DbCompetition[];
  selectedCompetitionId: number | null;
  categories: DbCategory[];
  submissionPage: SubmissionPage;
  initialSearch: string;
  initialCategoryId: number | null;
  initialStatus: string | null;
};

type View = "list" | "new" | "edit" | "import";

export default function SubmissionsShell({
  competitions,
  selectedCompetitionId,
  categories,
  submissionPage,
  initialSearch,
  initialCategoryId,
  initialStatus,
}: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>("list");
  const [editing, setEditing] = useState<DbSubmission | null>(null);

  const compId = selectedCompetitionId;
  const competition = competitions.find((c) => c.id === compId) ?? null;

  function selectCompetition(id: number) {
    router.push(`/organizer/submissions?comp=${id}`);
  }

  function handleSaved() {
    setView("list");
    setEditing(null);
    router.refresh();
  }

  if (view === "new" && compId) {
    return (
      <SubmissionForm
        competitionId={compId}
        categories={categories}
        onSaved={handleSaved}
        onCancel={() => setView("list")}
      />
    );
  }

  if (view === "edit" && editing && compId) {
    return (
      <SubmissionForm
        competitionId={compId}
        categories={categories}
        submission={editing}
        onSaved={handleSaved}
        onCancel={() => { setView("list"); setEditing(null); }}
      />
    );
  }

  if (view === "import" && compId && competition) {
    return (
      <CsvImport
        competition={competition}
        categories={categories}
        onDone={() => { setView("list"); router.refresh(); }}
        onCancel={() => setView("list")}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Competition picker */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-slate-700" htmlFor="comp-select">
          Competition
        </label>
        <select
          id="comp-select"
          value={compId ?? ""}
          onChange={(e) => selectCompetition(Number(e.target.value))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        >
          {competitions.length === 0 && (
            <option value="">— no competitions yet —</option>
          )}
          {competitions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {compId && (
          <>
            <button
              type="button"
              onClick={() => setView("new")}
              className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
            >
              <Plus size={15} aria-hidden="true" />
              Add submission
            </button>
            <button
              type="button"
              onClick={() => setView("import")}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload size={15} aria-hidden="true" />
              Import CSV
            </button>
            <a
              href="/docs/sample-submissions.csv"
              download="sample-submissions.csv"
              className="text-sm text-brand hover:underline"
            >
              Download sample CSV
            </a>
          </>
        )}
      </div>

      {/* Table */}
      {compId ? (
        <SubmissionsTable
          submissionPage={submissionPage}
          categories={categories}
          competitionId={compId}
          initialSearch={initialSearch}
          initialCategoryId={initialCategoryId}
          initialStatus={initialStatus as SubmissionStatus | null}
          onEdit={(sub) => { setEditing(sub); setView("edit"); }}
        />
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Create a competition first to manage submissions.
        </div>
      )}
    </div>
  );
}
