"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { enabledOAuthProviders, type OAuthProvider } from "@/lib/supabase/config";

const LABELS: Record<OAuthProvider, string> = {
  google: "Continue with Google",
  apple: "Continue with Apple",
};

/** Google / Apple sign-in buttons, shown only for providers turned on in env. */
export function OAuthButtons({ next = "/" }: { next?: string }) {
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (enabledOAuthProviders.length === 0) return null;

  async function start(provider: OAuthProvider) {
    setBusy(provider);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setError(`${provider === "google" ? "Google" : "Apple"} sign-in isn't available right now.`);
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      {enabledOAuthProviders.map((provider) => (
        <button
          key={provider}
          type="button"
          onClick={() => start(provider)}
          disabled={busy !== null}
          className="btn-secondary w-full"
        >
          {busy === provider ? "Redirecting…" : LABELS[provider]}
        </button>
      ))}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex items-center gap-3 py-2 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
