"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { backend } from "@/lib/auth/client";

type View = "signin" | "forgot" | "forgot-sent";

export default function LoginForm() {
  const router = useRouter();
  const [view, setView] = useState<View>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data, error: signInError } = await backend.auth.signIn.email({
      email,
      password,
    });

    if (signInError) {
      setLoading(false);
      if (signInError.code === "INVALID_EMAIL_OR_PASSWORD") {
        setError("Incorrect email or password.");
      } else {
        setError(signInError.message ?? "Sign-in failed. Please try again.");
      }
      return;
    }

    if (!data?.session) {
      setLoading(false);
      setError("Sign-in failed. Please try again.");
      return;
    }

    // Fetch the user's role from the server so we can redirect correctly
    // and set the juryflow_role cookie for the middleware.
    const res = await fetch("/api/auth/session-role", { method: "GET" });
    const json = res.ok ? await res.json() : null;
    const role: string = json?.role ?? "";

    if (role === "JUDGE") {
      router.push("/judge/dashboard");
    } else if (role === "ORGANIZER" || role === "SUPER_ADMIN") {
      router.push("/organizer/dashboard");
    } else {
      // Role not found — sign out and show an error.
      await backend.auth.signOut();
      setLoading(false);
      setError("Your account has not been assigned a role. Contact your administrator.");
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error: resetError } = await backend.auth.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/login`,
    });

    setLoading(false);
    if (resetError) {
      setError(resetError.message ?? "Could not send reset email.");
      return;
    }
    setView("forgot-sent");
  }

  if (view === "forgot-sent") {
    return (
      <div className="mt-6 rounded-lg bg-green-50 p-4 text-sm text-green-800">
        <p className="font-medium">Check your email</p>
        <p className="mt-1">
          If <span className="font-mono">{email}</span> has an account, a
          password reset link has been sent.
        </p>
        <button
          type="button"
          onClick={() => {
            setView("signin");
            setError("");
          }}
          className="mt-3 text-brand underline"
        >
          Back to sign in
        </button>
      </div>
    );
  }

  if (view === "forgot") {
    return (
      <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
        <p className="text-sm text-slate-600">
          Enter your email and we&apos;ll send a password reset link.
        </p>
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {loading ? "Sending…" : "Send reset link"}
        </button>
        <button
          type="button"
          onClick={() => {
            setView("signin");
            setError("");
          }}
          className="w-full text-center text-sm text-slate-500 hover:text-slate-700"
        >
          Back to sign in
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSignIn} className="mt-6 space-y-4">
      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-slate-700"
        >
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <button
            type="button"
            onClick={() => {
              setView("forgot");
              setError("");
            }}
            className="text-xs text-brand hover:underline"
          >
            Forgot password?
          </button>
        </div>
        <input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
