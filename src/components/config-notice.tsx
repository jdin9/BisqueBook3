import { isSupabaseConfigured } from "@/lib/supabase/config";

/** Shown only while the Supabase env vars are missing. */
export function ConfigNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      Accounts aren&apos;t connected yet: add the Supabase keys from <code>.env.example</code>.
    </div>
  );
}
