"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { backend } from "@/lib/auth/client";

export default function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    await backend.auth.signOut();
    // Clear the role cookie.
    await fetch("/api/auth/session-role", { method: "DELETE" });
    router.push("/login");
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="text-slate-400 hover:text-white disabled:opacity-60"
    >
      {loading ? "Signing out…" : "Sign out"}
    </button>
  );
}
