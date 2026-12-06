"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { REASONS, REPORT_KINDS, type ReportKind } from "@/lib/reports";
import { safeNextPath } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Someone reports a project, profile, recipe or collection. */
export async function reportContent(formData: FormData): Promise<void> {
  const kind = String(formData.get("kind")) as ReportKind;
  const id = String(formData.get("id") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  const back = safeNextPath(formData.get("back"));
  if (!REPORT_KINDS.includes(kind) || !UUID.test(id)) redirect(back);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect(`/sign-in?next=${encodeURIComponent(back)}`);
  const allowed = REASONS.find((r) => r.value === reason && (!r.kinds || r.kinds.includes(kind)));
  if (!allowed) redirect(`${back}${back.includes("?") ? "&" : "?"}report=reason#report`);
  if (reason === "other" && !note) redirect(`${back}${back.includes("?") ? "&" : "?"}report=note#report`);

  const { error } = await supabase.from("reports").insert({ target_kind: kind, target_id: id, reason, note: note || null });
  const outcome = !error ? "sent" : error.code === "23505" ? "already" : error.message.includes("own_content") ? "own" : "failed";
  redirect(`/report?outcome=${outcome}&kind=${kind}&back=${encodeURIComponent(back)}`);
}
