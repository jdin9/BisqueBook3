export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** False until the Supabase env vars are set (see .env.example). */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export type OAuthProvider = "google" | "apple";

/** Social sign-in buttons to show, from NEXT_PUBLIC_AUTH_PROVIDERS. */
export const enabledOAuthProviders: OAuthProvider[] = (
  process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? ""
)
  .split(",")
  .map((p) => p.trim().toLowerCase())
  .filter((p): p is OAuthProvider => p === "google" || p === "apple");
