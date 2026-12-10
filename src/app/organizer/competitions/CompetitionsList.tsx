"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { DbCompetition } from "@/types";
import CompetitionForm from "./CompetitionForm";
import CompetitionCard from "./CompetitionCard";

type Props = {
  competitions: DbCompetition[];
};

export default function CompetitionsList({ competitions: initial }: Props) {
  const [competitions, setCompetitions] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DbCompetition | null>(null);

  function handleCreated(comp: DbCompetition) {
    setCompetitions((prev) => [comp, ...prev]);
    setShowForm(false);
  }

  function handleUpdated(comp: DbCompetition) {
    setCompetitions((prev) => prev.map((c) => (c.id === comp.id ? comp : c)));
    setEditing(null);
  }

  if (showForm || editing) {
    return (
      <CompetitionForm
        competition={editing ?? undefined}
        onSaved={(comp) => {
          if (editing) handleUpdated(comp);
          else handleCreated(comp);
        }}
        onCancel={() => {
          setShowForm(false);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        >
          <Plus size={16} aria-hidden="true" />
          New competition
        </button>
      </div>

      {competitions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-medium text-slate-700">No competitions yet.</p>
          <p className="mt-1 text-sm text-slate-500">
            Create one to start managing categories, rounds and rubrics.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {competitions.map((c) => (
            <CompetitionCard
              key={c.id}
              competition={c}
              onEdit={() => setEditing(c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
