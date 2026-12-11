"use client";

import { useRef, useState, useTransition } from "react";
import { ChevronLeft, FileUp, AlertCircle, CheckCircle } from "lucide-react";
import type { DbCategory, DbCompetition } from "@/types";
import { MAX_FILE_BYTES, MAX_ROWS } from "@/lib/csv";
import {
  validateCsvForImport,
  importSubmissions,
  type CsvPreviewResult,
} from "@/lib/actions/submissions";
import type { ValidatedRow } from "@/lib/csv";

type Props = {
  competition: DbCompetition;
  categories: DbCategory[];
  onDone: () => void;
  onCancel: () => void;
};

type Step = "upload" | "preview" | "done";

const STATUS_STYLE: Record<ValidatedRow["status"], string> = {
  ok: "text-green-700 bg-green-50",
  duplicate_ref: "text-yellow-700 bg-yellow-50",
  duplicate_row: "text-yellow-700 bg-yellow-50",
  unknown_category: "text-red-700 bg-red-50",
  missing_fields: "text-red-700 bg-red-50",
  invalid_field: "text-red-700 bg-red-50",
};

const STATUS_LABEL: Record<ValidatedRow["status"], string> = {
  ok: "Ready",
  duplicate_ref: "Duplicate ref",
  duplicate_row: "Duplicate",
  unknown_category: "Bad category",
  missing_fields: "Missing fields",
  invalid_field: "Invalid value",
};

type ImportSummary = { imported: number; skipped: number; failed: number };

export default function CsvImport({ competition, categories, onDone, onCancel }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("upload");
  const [fileError, setFileError] = useState("");
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<ValidatedRow[]>([]);
  const [isParsing, startParsing] = useTransition();
  const [isImporting, startImporting] = useTransition();
  const [importResult, setImportResult] = useState<ImportSummary | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setFileError("");
    if (!file) return;

    // Check size before reading.
    if (file.size > MAX_FILE_BYTES) {
      setFileError(
        `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
      );
      return;
    }

    const text = await file.text();

    startParsing(async () => {
      const result: CsvPreviewResult = await validateCsvForImport(competition.id, text);
      if (!result.ok) {
        setFileError(result.error);
        return;
      }
      setCsvText(text);
      setPreview(result.rows);
      setStep("preview");
    });
  }

  async function handleConfirmImport() {
    startImporting(async () => {
      // The file text is sent again and checked again on the server.
      const result = await importSubmissions(competition.id, csvText);
      if (!result.ok) {
        setFileError(result.error);
        return;
      }
      setImportResult({
        imported: result.imported,
        skipped: result.skipped,
        failed: result.failed,
      });
      setStep("done");
    });
  }

  const okCount = preview.filter((r) => r.status === "ok").length;
  const errorCount = preview.length - okCount;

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
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Import CSV</h2>
          <p className="text-sm text-slate-500">{competition.name}</p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Step: upload */}
        {step === "upload" && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Upload a CSV with the columns:{" "}
              <code className="rounded bg-slate-100 px-1">title</code>,{" "}
              <code className="rounded bg-slate-100 px-1">team_name</code>,{" "}
              <code className="rounded bg-slate-100 px-1">category</code> (required)
              plus optional link and description columns.{" "}
              <a
                href="/docs/sample-submissions.csv"
                download="sample-submissions.csv"
                className="underline underline-offset-4 hover:text-slate-900"
              >
                Download sample CSV
              </a>
              .
            </p>

            <div className="text-sm text-slate-600">
              <p className="font-medium mb-1">Valid categories for this competition:</p>
              {categories.length === 0 ? (
                <p className="text-amber-600">
                  No categories set - add categories to the competition first.
                </p>
              ) : (
                <ul className="list-disc list-inside space-y-0.5">
                  {categories.map((c) => (
                    <li key={c.id}>{c.name}</li>
                  ))}
                </ul>
              )}
            </div>

            <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 p-8 hover:border-pink-deep hover:bg-pink-soft transition-colors">
              <FileUp size={28} className="text-slate-400" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-700">
                {isParsing ? "Checking the file..." : "Click to choose a CSV file"}
              </span>
              <span className="text-xs text-slate-400">
                Max {MAX_FILE_BYTES / 1024 / 1024} MB and {MAX_ROWS} rows
              </span>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={handleFileChange}
                disabled={isParsing}
              />
            </label>

            {fileError && (
              <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                {fileError}
              </div>
            )}
          </div>
        )}

        {/* Step: preview */}
        {step === "preview" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">
                <span className="font-medium text-green-700">{okCount} rows ready</span>
                {errorCount > 0 && (
                  <span className="ml-2 font-medium text-red-600">
                    - {errorCount} with problems (will be skipped)
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStep("upload");
                  setPreview([]);
                  setCsvText("");
                  setFileError("");
                }}
                className="text-sm text-slate-500 hover:text-slate-700 underline"
              >
                Choose a different file
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 text-left">#</th>
                    <th className="px-3 py-2 text-left">Title</th>
                    <th className="px-3 py-2 text-left">Team</th>
                    <th className="px-3 py-2 text-left">Category</th>
                    <th className="px-3 py-2 text-left">Ext. ref</th>
                    <th className="px-3 py-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((r) => (
                    <tr key={r.rowIndex} className="border-b border-slate-100 last:border-0">
                      <td className="px-3 py-2 text-slate-400">{r.rowIndex}</td>
                      <td className="px-3 py-2 text-slate-900">
                        {r.row.title || <em className="text-slate-400">empty</em>}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{r.row.team_name || "-"}</td>
                      <td className="px-3 py-2 text-slate-600">{r.row.category || "-"}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-400">
                        {r.row.imported_reference || "-"}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[r.status]}`}
                        >
                          {STATUS_LABEL[r.status]}
                        </span>
                        {r.message && (
                          <p className="mt-0.5 text-xs text-slate-500">{r.message}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {fileError && (
              <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                {fileError}
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={okCount === 0 || isImporting}
                className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {isImporting ? "Importing..." : `Confirm import (${okCount} rows)`}
              </button>
            </div>
          </div>
        )}

        {/* Step: done */}
        {step === "done" && importResult && (
          <div className="space-y-4 text-center">
            <CheckCircle size={40} className="mx-auto text-green-600" aria-hidden="true" />
            <div>
              <p className="text-lg font-semibold text-slate-900">Import complete</p>
              <p className="mt-1 text-sm text-slate-600">
                <span className="font-medium text-green-700">
                  {importResult.imported} submissions imported.
                </span>
                {importResult.skipped > 0 && (
                  <span className="ml-1 text-slate-500">
                    {importResult.skipped} skipped because of problems.
                  </span>
                )}
              </p>
              {importResult.failed > 0 && (
                <p className="mt-2 text-sm text-red-600">
                  {importResult.failed} rows could not be saved. Upload the file again to
                  retry them; rows that were already saved will be skipped as duplicates.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onDone}
              className="rounded-lg bg-brand px-6 py-2 text-sm font-medium text-white hover:bg-brand-dark"
            >
              Back to submissions
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
