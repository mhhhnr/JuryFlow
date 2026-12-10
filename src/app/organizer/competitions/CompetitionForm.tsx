"use client";

/**
 * Create / edit competition form.
 *
 * Sections:
 *   1. Basic details (name, description, status, dates)
 *   2. Categories
 *   3. Judging rounds
 *   4. Rubric criteria (weights must total 100%)
 */

import { useState, useTransition } from "react";
import { Plus, Trash2, ChevronLeft } from "lucide-react";
import type { DbCompetition } from "@/types";
import { DEFAULT_RUBRIC, weightsAreValid } from "@/lib/scoring";
import {
  createCompetition,
  updateCompetition,
  type CompetitionFormData,
} from "@/lib/actions/competitions";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_CATEGORIES = [
  "Workplace efficiency",
  "Daily life enhancement",
  "Commercial potential",
  "Social good",
  "Personal expression",
];

const ROUND_TYPE_LABELS = {
  AI_HUMAN_SCREENING: "AI + Human Screening",
  EXPERT_JUDGING: "Expert Judging",
  FINAL_JUDGING: "Final Judging",
} as const;

type RoundType = keyof typeof ROUND_TYPE_LABELS;

// ---------------------------------------------------------------------------
// Local state types
// ---------------------------------------------------------------------------

type CategoryRow = { key: string; name: string };
type RoundRow = {
  key: string;
  name: string;
  round_type: RoundType;
  starts_at: string;
  ends_at: string;
  submission_deadline: string;
};
type CriterionRow = { key: string; name: string; weight: string };

function uid() {
  return Math.random().toString(36).slice(2);
}

function toCategory(name: string): CategoryRow {
  return { key: uid(), name };
}

function defaultCriteria(): CriterionRow[] {
  return DEFAULT_RUBRIC.map((c) => ({
    key: uid(),
    name: c.name,
    weight: String(c.weight),
  }));
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  competition?: DbCompetition;
  onSaved: (comp: DbCompetition) => void;
  onCancel: () => void;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CompetitionForm({ competition, onSaved, onCancel }: Props) {
  const isEdit = !!competition;
  const [isPending, startTransition] = useTransition();

  // Basic fields
  const [name, setName] = useState(competition?.name ?? "");
  const [description, setDescription] = useState(competition?.description ?? "");
  const [status, setStatus] = useState<CompetitionFormData["status"]>(
    competition?.status ?? "DRAFT",
  );
  const [submissionOpen, setSubmissionOpen] = useState(
    competition?.submission_open ?? "",
  );
  const [submissionClose, setSubmissionClose] = useState(
    competition?.submission_close ?? "",
  );

  // Categories
  const [categories, setCategories] = useState<CategoryRow[]>(
    competition
      ? [] // loaded from DB on edit — for now starts empty; parent fetches
      : DEFAULT_CATEGORIES.map(toCategory),
  );

  // Rounds
  const [rounds, setRounds] = useState<RoundRow[]>([]);

  // Criteria
  const [criteria, setCriteria] = useState<CriterionRow[]>(
    competition ? [] : defaultCriteria(),
  );

  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState<
    "details" | "categories" | "rounds" | "rubric"
  >("details");

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  function totalWeight() {
    return criteria.reduce((s, c) => s + (parseFloat(c.weight) || 0), 0);
  }

  const weightsOk =
    criteria.length === 0 ||
    weightsAreValid(
      criteria.map((c) => ({ name: c.name, weight: parseFloat(c.weight) || 0 })),
    );

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  function addCategory() {
    setCategories((prev) => [...prev, { key: uid(), name: "" }]);
  }

  function removeCategory(key: string) {
    setCategories((prev) => prev.filter((c) => c.key !== key));
  }

  function updateCategory(key: string, name: string) {
    setCategories((prev) =>
      prev.map((c) => (c.key === key ? { ...c, name } : c)),
    );
  }

  function addRound() {
    setRounds((prev) => [
      ...prev,
      {
        key: uid(),
        name: "",
        round_type: "EXPERT_JUDGING",
        starts_at: "",
        ends_at: "",
        submission_deadline: "",
      },
    ]);
  }

  function removeRound(key: string) {
    setRounds((prev) => prev.filter((r) => r.key !== key));
  }

  function updateRound(key: string, patch: Partial<Omit<RoundRow, "key">>) {
    setRounds((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  }

  function addCriterion() {
    setCriteria((prev) => [...prev, { key: uid(), name: "", weight: "0" }]);
  }

  function removeCriterion(key: string) {
    setCriteria((prev) => prev.filter((c) => c.key !== key));
  }

  function updateCriterion(key: string, patch: Partial<Omit<CriterionRow, "key">>) {
    setCriteria((prev) =>
      prev.map((c) => (c.key === key ? { ...c, ...patch } : c)),
    );
  }

  // ---------------------------------------------------------------------------
  // Submit
  // ---------------------------------------------------------------------------

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!weightsOk) {
      setError("Rubric weights must total exactly 100%.");
      setActiveSection("rubric");
      return;
    }

    const formData: CompetitionFormData = {
      name,
      description,
      status,
      submission_open: submissionOpen || null,
      submission_close: submissionClose || null,
      categories: categories
        .filter((c) => c.name.trim())
        .map((c, i) => ({ name: c.name.trim(), sort_order: i })),
      rounds: rounds
        .filter((r) => r.name.trim())
        .map((r, i) => ({
          name: r.name.trim(),
          round_type: r.round_type,
          sort_order: i,
          starts_at: r.starts_at || null,
          ends_at: r.ends_at || null,
          submission_deadline: r.submission_deadline || null,
        })),
      criteria: criteria
        .filter((c) => c.name.trim())
        .map((c, i) => ({
          name: c.name.trim(),
          weight: parseFloat(c.weight) || 0,
          sort_order: i,
        })),
    };

    startTransition(async () => {
      const result = isEdit
        ? await updateCompetition(competition!.id, formData)
        : await createCompetition(formData);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      // Build a minimal DbCompetition to pass back for optimistic UI update.
      const updated: DbCompetition = {
        id: result.competitionId,
        org_id: competition?.org_id ?? 0,
        name: formData.name,
        description: formData.description,
        status: formData.status,
        submission_open: formData.submission_open ?? null,
        submission_close: formData.submission_close ?? null,
        created_by: competition?.created_by ?? "",
        created_at: competition?.created_at ?? new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      onSaved(updated);
    });
  }

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const sections = [
    { id: "details", label: "Details" },
    { id: "categories", label: "Categories" },
    { id: "rounds", label: "Rounds" },
    { id: "rubric", label: "Rubric" },
  ] as const;

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      {/* Header */}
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
          {isEdit ? "Edit competition" : "New competition"}
        </h2>
      </div>

      {/* Section tabs */}
      <div className="flex gap-1 border-b border-slate-200 px-6">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveSection(s.id)}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeSection === s.id
                ? "border-brand text-brand"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {s.label}
            {s.id === "rubric" && criteria.length > 0 && !weightsOk && (
              <span className="ml-1 text-red-500">!</span>
            )}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="p-6 space-y-5">
          {/* ---------------------------------------------------------------- */}
          {/* DETAILS */}
          {/* ---------------------------------------------------------------- */}
          {activeSection === "details" && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Competition name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as CompetitionFormData["status"])
                  }
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="JUDGING">Judging</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Submission opens
                  </label>
                  <input
                    type="date"
                    value={submissionOpen}
                    onChange={(e) => setSubmissionOpen(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Submission closes
                  </label>
                  <input
                    type="date"
                    value={submissionClose}
                    onChange={(e) => setSubmissionClose(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>
              </div>
            </>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* CATEGORIES */}
          {/* ---------------------------------------------------------------- */}
          {activeSection === "categories" && (
            <div className="space-y-3">
              <p className="text-sm text-slate-500">
                Categories let participants choose their entry&apos;s focus area.
              </p>
              {categories.map((cat) => (
                <div key={cat.key} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => updateCategory(cat.key, e.target.value)}
                    placeholder="Category name"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                  <button
                    type="button"
                    onClick={() => removeCategory(cat.key)}
                    aria-label="Remove category"
                    className="text-slate-400 hover:text-red-500"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addCategory}
                className="flex items-center gap-1 text-sm text-brand hover:underline"
              >
                <Plus size={14} aria-hidden="true" /> Add category
              </button>
            </div>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* ROUNDS */}
          {/* ---------------------------------------------------------------- */}
          {activeSection === "rounds" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-500">
                Define the judging rounds for this competition.
              </p>
              {rounds.map((round) => (
                <div
                  key={round.key}
                  className="rounded-lg border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          Round name
                        </label>
                        <input
                          type="text"
                          value={round.name}
                          onChange={(e) =>
                            updateRound(round.key, { name: e.target.value })
                          }
                          placeholder="e.g. Preliminary screening"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          Round type
                        </label>
                        <select
                          value={round.round_type}
                          onChange={(e) =>
                            updateRound(round.key, {
                              round_type: e.target.value as RoundType,
                            })
                          }
                          className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                        >
                          {Object.entries(ROUND_TYPE_LABELS).map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-600">
                            Start date
                          </label>
                          <input
                            type="date"
                            value={round.starts_at}
                            onChange={(e) =>
                              updateRound(round.key, { starts_at: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600">
                            End date
                          </label>
                          <input
                            type="date"
                            value={round.ends_at}
                            onChange={(e) =>
                              updateRound(round.key, { ends_at: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600">
                            Submission deadline
                          </label>
                          <input
                            type="date"
                            value={round.submission_deadline}
                            onChange={(e) =>
                              updateRound(round.key, {
                                submission_deadline: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRound(round.key)}
                      aria-label="Remove round"
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addRound}
                className="flex items-center gap-1 text-sm text-brand hover:underline"
              >
                <Plus size={14} aria-hidden="true" /> Add round
              </button>
            </div>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* RUBRIC */}
          {/* ---------------------------------------------------------------- */}
          {activeSection === "rubric" && (
            <div className="space-y-3">
              <p className="text-sm text-slate-500">
                Criteria weights must total exactly 100%.
              </p>
              {criteria.map((crit) => (
                <div key={crit.key} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={crit.name}
                    onChange={(e) =>
                      updateCriterion(crit.key, { name: e.target.value })
                    }
                    placeholder="Criterion name"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="0.5"
                      value={crit.weight}
                      onChange={(e) =>
                        updateCriterion(crit.key, { weight: e.target.value })
                      }
                      className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                    />
                    <span className="text-sm text-slate-500">%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCriterion(crit.key)}
                    aria-label="Remove criterion"
                    className="text-slate-400 hover:text-red-500"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={addCriterion}
                  className="flex items-center gap-1 text-sm text-brand hover:underline"
                >
                  <Plus size={14} aria-hidden="true" /> Add criterion
                </button>
                <span
                  className={`text-sm font-medium ${
                    weightsOk ? "text-green-600" : "text-red-500"
                  }`}
                >
                  Total: {totalWeight().toFixed(1)}%
                  {weightsOk ? " ✓" : " (must be 100%)"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
          <div>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
          <div className="flex gap-3">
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
              {isPending
                ? "Saving…"
                : isEdit
                  ? "Save changes"
                  : "Create competition"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
