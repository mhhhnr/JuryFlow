import Link from "next/link";
import { Scale } from "lucide-react";

// Phase 1: login screen layout only.
// Real sign-in with Amplify Auth is added in Phase 2.
export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-navy px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <div className="mb-6 flex items-center gap-2 text-xl font-semibold text-navy">
          <Scale size={24} aria-hidden="true" />
          JuryFlow
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">
          From scattered submissions to confident decisions.
        </p>

        <form className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <button
            type="button"
            disabled
            className="w-full cursor-not-allowed rounded-lg bg-brand/50 px-4 py-2 font-medium text-white"
          >
            Sign in (enabled in Phase 2)
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Preview workspaces (temporary, removed when auth is added)
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Link
              href="/organizer/dashboard"
              className="rounded-lg bg-brand px-4 py-2 text-center text-sm font-medium text-white hover:bg-brand-dark"
            >
              Organizer
            </Link>
            <Link
              href="/judge/dashboard"
              className="rounded-lg border border-brand px-4 py-2 text-center text-sm font-medium text-brand hover:bg-brand-soft"
            >
              Judge
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
