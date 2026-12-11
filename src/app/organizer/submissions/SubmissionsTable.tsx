"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import type { DbCategory, DbSubmission, SubmissionStatus } from "@/types";
import type { SubmissionPage } from "@/lib/data/submissions";

const STATUS_OPTIONS: { value: SubmissionStatus | ""; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "WITHDRAWN", label: "Withdrawn" },
  { value: "DISQUALIFIED", label: "Disqualified" },
];

const STATUS_COLOR: Record<SubmissionStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  SUBMITTED: "bg-green-100 text-green-700",
  WITHDRAWN: "bg-yellow-100 text-yellow-700",
  DISQUALIFIED: "bg-red-100 text-red-600",
};

type Props = {
  submissionPage: SubmissionPage;
  categories: DbCategory[];
  competitionId: number;
  initialSearch: string;
  initialCategoryId: number | null;
  initialStatus: SubmissionStatus | null;
  onEdit: (sub: DbSubmission) => void;
};

export default function SubmissionsTable({
  submissionPage,
  categories,
  competitionId,
  initialSearch,
  initialCategoryId,
  initialStatus,
  onEdit,
}: Props) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);

  function buildUrl(overrides: Record<string, string | number | null>) {
    const params = new URLSearchParams();
    params.set("comp", String(competitionId));
    const q = "q" in overrides ? overrides.q : initialSearch;
    const cat = "cat" in overrides ? overrides.cat : initialCategoryId;
    const status = "status" in overrides ? overrides.status : initialStatus;
    const page = "page" in overrides ? overrides.page : submissionPage.page;
    if (q) params.set("q", String(q));
    if (cat) params.set("cat", String(cat));
    if (status) params.set("status", String(status));
    if (page && Number(page) > 1) params.set("page", String(page));
    return `/organizer/submissions?${params.toString()}`;
  }

  const applySearch = useCallback(() => {
    router.push(buildUrl({ q: search, page: 1 }));
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
          <Search size={15} className="text-slate-400" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search title, team or ref…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applySearch()}
            className="flex-1 text-sm outline-none"
          />
        </div>
        <select
          value={initialCategoryId ?? ""}
          onChange={(e) =>
            router.push(buildUrl({ cat: e.target.value || null, page: 1 }))
          }
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={initialStatus ?? ""}
          onChange={(e) =>
            router.push(buildUrl({ status: e.target.value || null, page: 1 }))
          }
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          aria-label="Filter by status"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={applySearch}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        >
          Search
        </button>
      </div>

      {/* Table */}
      {submissionPage.rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No submissions match your filters.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 sr-only">Actions</th>
              </tr>
            </thead>
            <tbody>
              {submissionPage.rows.map((sub) => (
                <tr
                  key={sub.id}
                  className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                >
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {sub.reference}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {sub.title}
                    {sub.imported_reference && (
                      <span className="ml-2 text-xs text-slate-400">
                        ({sub.imported_reference})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {sub.team_name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {sub.category_name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOR[sub.status]}`}
                    >
                      {sub.status.charAt(0) + sub.status.slice(1).toLowerCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onEdit(sub)}
                      aria-label={`Edit ${sub.title}`}
                      className="rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {submissionPage.pageCount > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
          <span>
            Page {submissionPage.page} of {submissionPage.pageCount} ·{" "}
            {submissionPage.total} total
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={submissionPage.page <= 1}
              onClick={() =>
                router.push(buildUrl({ page: submissionPage.page - 1 }))
              }
              className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft size={14} aria-hidden="true" /> Prev
            </button>
            <button
              type="button"
              disabled={submissionPage.page >= submissionPage.pageCount}
              onClick={() =>
                router.push(buildUrl({ page: submissionPage.page + 1 }))
              }
              className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40 hover:bg-slate-50"
            >
              Next <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
