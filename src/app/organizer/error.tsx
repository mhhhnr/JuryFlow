"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Shown when any organizer page fails to load. It replaces only the page area,
 * so the sidebar stays visible and the user can retry or go somewhere else.
 */
export default function OrganizerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Organizer page error:", error);
  }, [error]);

  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-line bg-pink-soft p-8 text-center">
      <h2 className="text-lg font-semibold text-ink">This page hit a problem</h2>
      <p className="mt-2 text-sm text-ink/70">
        Nothing was lost. You can try again, or use the menu on the left to go somewhere else.
      </p>
      {error.digest ? (
        <p className="mt-3 text-xs text-ink/50">Error code: {error.digest}</p>
      ) : null}
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-full bg-pink px-5 py-2 text-sm font-medium text-ink hover:bg-pink-deep"
        >
          Try again
        </button>
        <Link
          href="/organizer/dashboard"
          className="rounded-full border border-line bg-white px-5 py-2 text-sm font-medium text-ink hover:bg-surface"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}
