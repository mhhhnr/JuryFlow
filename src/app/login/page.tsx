import { Scale } from "lucide-react";
import LoginForm from "./LoginForm";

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
        <LoginForm />
      </div>
    </main>
  );
}
