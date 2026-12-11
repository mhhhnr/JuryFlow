"use client";

import { useState, useTransition } from "react";
import { ChevronLeft } from "lucide-react";
import type { DbCategory, DbSubmission } from "@/types";
import {
  createSubmission,
  updateSubmission,
  type SubmissionFormData,
} from "@/lib/actions/submissions";

type Props = {
  competitionId: number;
  categories: DbCategory[];
  submission?: DbSubmission & { team_name?: string | null };
  onSaved: () => void;
  onCancel: () => void;
};

export default function SubmissionForm({
  competitionId,
  categories,
  submission,
  onSaved,
  onCancel,
}: Props) {
  const isEdit = !!submission;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [teamName, setTeamName] = useState(submission?.team_name ?? "");
  const [categoryId, setCategoryId] = useState<number | "">(
    submission?.category_id ?? "",
  );
  const [title, setTitle] = useState(submission?.title ?? "");
  const [description, setDescription] = useState(submission?.description ?? "");
  const [status, setStatus] = useState<SubmissionFormData["status"]>(
    (submission?.status as SubmissionFormData["status"]) ?? "SUBMITTED",
  );
  const [problemStatement, setProblemStatement] = useState(
    submission?.problem_statement ?? "",
  );
  const [solutionDescription, setSolutionDescription] = useState(
    submission?.solution_description ?? "",
  );
  const [githubUrl, setGithubUrl] = useState(submission?.github_url ?? "");
  const [liveDemoUrl, setLiveDemoUrl] = useState(submission?.live_demo_url ?? "");
  const [demoVideoUrl, setDemoVideoUrl] = useState(submission?.demo_video_url ?? "");
  const [articleUrl, setArticleUrl] = useState(submission?.article_url ?? "");
  const [importedRef, setImportedRef] = useState(submission?.imported_reference ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const formData: SubmissionFormData = {
      competition_id: competitionId,
      team_name: teamName,
      category_id: categoryId === "" ? null : Number(categoryId),
      title,
      description,
      status: status as SubmissionFormData["status"],
      problem_statement: problemStatement,
      solution_description: solutionDescription,
      github_url: githubUrl,
      live_demo_url: liveDemoUrl,
      demo_video_url: demoVideoUrl,
      article_url: articleUrl,
      imported_reference: importedRef,
    };

    startTransition(async () => {
      const result = isEdit
        ? await updateSubmission(submission!.id, formData)
        : await createSubmission(formData);

      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    });
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4">
        <button
          type="button"
          onClick={onCancel}
          className="text-slate-400 hover:text-slate-700"
          aria-label="Back"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h2 className="text-lg font-semibold text-slate-900">
          {isEdit ? "Edit submission" : "New submission"}
        </h2>
        {submission && (
          <span className="font-mono text-sm text-slate-400">
            {submission.reference}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Team name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <select
              value={categoryId}
              onChange={(e) =>
                setCategoryId(e.target.value === "" ? "" : Number(e.target.value))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            >
              <option value="">— none —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as SubmissionFormData["status"])}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            >
              <option value="SUBMITTED">Submitted</option>
              <option value="DRAFT">Draft</option>
              <option value="WITHDRAWN">Withdrawn</option>
              <option value="DISQUALIFIED">Disqualified</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              External reference
            </label>
            <input
              type="text"
              value={importedRef}
              onChange={(e) => setImportedRef(e.target.value)}
              placeholder="e.g. EXT-0001"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Problem statement
          </label>
          <textarea
            rows={2}
            value={problemStatement}
            onChange={(e) => setProblemStatement(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Solution description
          </label>
          <textarea
            rows={2}
            value={solutionDescription}
            onChange={(e) => setSolutionDescription(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              GitHub URL
            </label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/…"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Live demo URL
            </label>
            <input
              type="url"
              value={liveDemoUrl}
              onChange={(e) => setLiveDemoUrl(e.target.value)}
              placeholder="https://…"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Demo video URL
            </label>
            <input
              type="url"
              value={demoVideoUrl}
              onChange={(e) => setDemoVideoUrl(e.target.value)}
              placeholder="https://youtu.be/…"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Article URL
            </label>
            <input
              type="url"
              value={articleUrl}
              onChange={(e) => setArticleUrl(e.target.value)}
              placeholder="https://dev.to/…"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {isPending ? "Saving…" : isEdit ? "Save changes" : "Create submission"}
          </button>
        </div>
      </form>
    </div>
  );
}
