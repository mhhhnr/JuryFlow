"use client";

import { useState } from "react";
import { backend } from "@/lib/auth/client";

export default function SignOutButton() {
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);

    // Both steps are best effort: whatever happens, the user ends up on /login.
    try {
      await backend.auth.signOut();
    } catch {
      // ignore
    }
    try {
      await fetch("/api/auth/session-role", { method: "DELETE" });
    } catch {
      // ignore
    }

    // A full page load, so no cached page from the signed-in session is reused.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={busy}
      className="text-sm text-slate-600 underline-offset-4 hover:text-ink hover:underline disabled:opacity-60"
    >
      {busy ? "Signing out..." : "Sign out ↗"}
    </button>
  );
}
