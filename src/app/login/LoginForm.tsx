"use client";

import { useState } from "react";
import { backend } from "@/lib/auth/client";

type View = "signin" | "forgot" | "forgot-sent";

const labelClass =
  "block text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500";
const inputClass =
  "mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 text-ink placeholder:text-slate-400 focus:border-ink focus:outline-none";
const primaryButton =
  "w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-60";
const linkButton = "text-sm text-slate-600 underline-offset-4 hover:text-ink hover:underline";

// Where each role goes after signing in.
function destinationFor(role: string): string | null {
  if (role === "JUDGE") return "/judge/dashboard";
  if (role === "ORGANIZER" || role === "SUPER_ADMIN") return "/organizer/dashboard";
  return null;
}

export default function LoginForm() {
  const [view, setView] = useState<View>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Show a message and unlock the button. Used by every failure path, so the
  // button can never stay stuck on "Signing in...".
  function fail(message: string) {
    setError(message);
    setLoading(false);
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data, error: signInError } = await backend.auth.signIn.email({
        email,
        password,
      });

      if (signInError) {
        if (signInError.code === "INVALID_EMAIL_OR_PASSWORD") {
          fail("Incorrect email or password.");
        } else {
          fail(signInError.message ?? "Sign-in failed. Please try again.");
        }
        return;
      }

      if (!data?.session) {
        fail("Sign-in failed. Please try again.");
        return;
      }

      // Ask the server for this user's role. The server also sets the
      // juryflow_role cookie that the route guard reads.
      // redirect: "error" makes a redirect throw instead of returning a web page.
      const res = await fetch("/api/auth/session-role", {
        method: "GET",
        cache: "no-store",
        redirect: "error",
      });

      if (res.status === 401) {
        fail(
          "You signed in, but the server could not read your session. Please try again."
        );
        return;
      }
      if (!res.ok) {
        fail("Could not load your account role. Please try again.");
        return;
      }

      const json = await res.json();
      const destination = destinationFor(json?.role ?? "");

      if (!destination) {
        try {
          await backend.auth.signOut();
        } catch {
          // Signing out is best effort here; the message below is what matters.
        }
        fail("Your account has not been assigned a role. Contact your administrator.");
        return;
      }

      // A full page load (not router.push) so the new cookie is sent and no
      // earlier cached redirect is reused.
      window.location.assign(destination);
    } catch {
      fail("Something went wrong while signing in. Please refresh the page and try again.");
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error: resetError } = await backend.auth.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/login`,
      });

      if (resetError) {
        fail(resetError.message ?? "Could not send reset email.");
        return;
      }
      setLoading(false);
      setView("forgot-sent");
    } catch {
      fail("Could not send the reset email. Please try again.");
    }
  }

  const errorBox = error ? (
    <p
      role="alert"
      className="rounded-xl border border-pink-deep bg-pink-soft px-4 py-3 text-sm text-ink"
    >
      {error}
    </p>
  ) : null;

  if (view === "forgot-sent") {
    return (
      <div className="mt-8 rounded-2xl bg-pink-soft p-6 text-sm text-slate-700">
        <p className="font-medium text-ink">Check your email</p>
        <p className="mt-2">
          If <span className="font-mono">{email}</span> has an account, a
          password reset link has been sent.
        </p>
        <button
          type="button"
          onClick={() => {
            setView("signin");
            setError("");
          }}
          className={`mt-4 ${linkButton}`}
        >
          Back to sign in
        </button>
      </div>
    );
  }

  if (view === "forgot") {
    return (
      <form onSubmit={handleForgotPassword} className="mt-8 space-y-5">
        <p className="text-sm text-slate-600">
          Enter your email and we will send a password reset link.
        </p>
        <div>
          <label htmlFor="email" className={labelClass}>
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
            className={inputClass}
          />
        </div>
        {errorBox}
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? "Sending..." : "Send reset link"}
        </button>
        <button
          type="button"
          onClick={() => {
            setView("signin");
            setError("");
          }}
          className={linkButton}
        >
          Back to sign in
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSignIn} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className={labelClass}>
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
          className={inputClass}
        />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <button
            type="button"
            onClick={() => {
              setView("forgot");
              setError("");
            }}
            className="text-xs text-slate-500 underline-offset-4 hover:text-ink hover:underline"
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
          className={inputClass}
        />
      </div>
      {errorBox}
      <button type="submit" disabled={loading} className={primaryButton}>
        {loading ? "Signing in..." : "Sign in →"}
      </button>
    </form>
  );
}
