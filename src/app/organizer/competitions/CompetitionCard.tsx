"use client";

import { Pencil } from "lucide-react";
import type { DbCompetition, CompetitionStatus } from "@/types";

const STATUS_LABEL: Record<CompetitionStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  JUDGING: "Judging",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
};

const STATUS_COLOR: Record<CompetitionStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  ACTIVE: "bg-green-100 text-green-700",
  JUDGING: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-purple-100 text-purple-700",
  ARCHIVED: "bg-slate-100 text-slate-500",
};

type Props = {
  competition: DbCompetition;
  onEdit: () => void;
};

export default function CompetitionCard({ competition, onEdit }: Props) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
      <div>
        <div className="flex items-center gap-3">
          <span className="font-medium text-slate-900">{competition.name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOR[competition.status]}`}
          >
            {STATUS_LABEL[competition.status]}
          </span>
        </div>
        {competition.description && (
          <p className="mt-0.5 text-sm text-slate-500 line-clamp-1">
            {competition.description}
          </p>
        )}
        {(competition.submission_open || competition.submission_close) && (
          <p className="mt-1 text-xs text-slate-400">
            {competition.submission_open && `Opens ${competition.submission_open}`}
            {competition.submission_open && competition.submission_close && " · "}
            {competition.submission_close && `Closes ${competition.submission_close}`}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${competition.name}`}
        className="ml-4 flex-shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
