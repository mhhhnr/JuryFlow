import LoginForm from "./LoginForm";

// Simple split screen: a pastel pink statement on the left, the form on the right.
export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-surface md:grid-cols-2">
      <section className="flex flex-col justify-between bg-pink px-8 py-10 md:p-16">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.22em]">
          <span className="h-2.5 w-2.5 rounded-full bg-ink" aria-hidden="true" />
          JuryFlow
        </p>

        <div className="py-16 md:py-0">
          <h1 className="text-4xl font-light leading-[1.05] tracking-tight md:text-6xl">
            From scattered submissions to confident decisions.
          </h1>
          <p className="mt-6 max-w-md text-base text-slate-700">
            One calm workspace for organizers and judges to review projects,
            score them fairly and decide with evidence.
          </p>
        </div>

        <p className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
          Organizers · Judges
        </p>
      </section>

      <section className="flex items-center px-8 py-14 md:px-16">
        <div className="w-full max-w-sm">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">
            01 / Sign in
          </p>
          <h2 className="mt-3 text-3xl font-light tracking-tight">Welcome back</h2>
          <LoginForm />
          <p className="mt-10 text-xs text-slate-500">
            Accounts are created by invitation. There is no public sign-up.
          </p>
        </div>
      </section>
    </main>
  );
}
