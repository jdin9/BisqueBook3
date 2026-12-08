"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/site";
import { CATALOG, CLAY_COLOURS, CONES, COLOURS, FINISHES, isCatalogKind, type CatalogKind } from "@/lib/catalog";
import type { FormState } from "@/app/auth/actions";

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function requireAdmin(): Promise<Supabase> {
  if (!(await isAdmin())) throw new Error("Admins only.");
  return createClient();
}

function text(formData: FormData, key: string, max = 200): string {
  return String(formData.get(key) ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

function pick(formData: FormData, key: string, allowed: readonly string[]): string[] {
  const chosen = new Set(formData.getAll(key).map(String));
  return allowed.filter((v) => chosen.has(v));
}

function kindFrom(formData: FormData): CatalogKind {
  const kind = formData.get("catalog");
  if (!isCatalogKind(kind)) throw new Error("Unknown catalog.");
  return kind;
}

/** Brand id for a name, creating the brand when it's new. */
async function brandId(supabase: Supabase, name: string): Promise<string> {
  const { data: brands, error } = await supabase.from("brands").select("id, name");
  if (error) throw error;
  const found = brands.find((b) => b.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const { data, error: insertError } = await supabase
    .from("brands")
    .insert({ name })
    .select("id")
    .single();
  if (insertError) throw insertError;
  return data.id;
}

// ---------------------------------------------------------------------------
// One item: add or edit
// ---------------------------------------------------------------------------

export async function saveCatalogItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await requireAdmin();
  const catalog = kindFrom(formData);
  const config = CATALOG[catalog];
  const id = text(formData, "id");

  const brand = text(formData, "brand", 80);
  const name = text(formData, "name", 120);
  const line = text(formData, "line", 80);
  const code = text(formData, "code", 40);
  const kind = text(formData, "kind");
  const cones = pick(formData, "cones", CONES);
  const fields = { brand, name, line, code, kind, cones: cones.join(",") };

  if (!brand) return { error: "Enter a brand.", fields };
  if (!name) return { error: "Enter a name.", fields };
  if (!config.kinds.some((k) => k.value === kind)) return { error: "Pick a type.", fields };

  const row: Record<string, unknown> = {
    brand_id: await brandId(supabase, brand),
    name,
    line: line || null,
    code: code || null,
    kind,
    cones,
    colours: pick(formData, "colours", COLOURS),
    retired: formData.get("retired") === "on",
  };
  if (config.hasFinishes) row.finishes = pick(formData, "finishes", FINISHES);

  const { data: saved, error } = id
    ? await supabase.from(config.table).update(row).eq("id", id).select("status").maybeSingle()
    : await supabase.from(config.table).insert({ ...row, status: "approved" }).select("status").maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return { error: `That ${config.singular} is already in the catalog.`, fields };
    }
    return { error: "Couldn't save. Please try again.", fields };
  }

  revalidatePath(`/admin/${catalog}`);
  if (formData.get("then") === "another") {
    return { message: `Saved ${code ? `${code} ` : ""}${name}. Add the next one.`, fields: { brand, line, kind, cones: cones.join(",") } };
  }
  // Unverified items: back to the item, so it can be approved next.
  if (id && saved?.status === "pending") redirect(`/admin/${catalog}/${id}?saved=1`);
  redirect(`/admin/${catalog}?saved=1`);
}

export async function deleteCatalogItem(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const catalog = kindFrom(formData);
  const id = text(formData, "id");
  const { error } = await supabase.from(CATALOG[catalog].table).delete().eq("id", id);
  // Items used in a project can't be deleted (the project would lose its record); discontinue them instead.
  if (error?.code === "23503") redirect(`/admin/${catalog}/${id}?in_use=1`);
  revalidatePath(`/admin/${catalog}`);
  redirect(`/admin/${catalog}?deleted=1`);
}

// ---------------------------------------------------------------------------
// Bulk add: paste rows from a spreadsheet or a list
// ---------------------------------------------------------------------------

type Row = { brand: string; name: string; code: string; line: string };

const HEADER_NAMES: Record<string, keyof Row> = {
  brand: "brand", maker: "brand", manufacturer: "brand",
  name: "name", glaze: "name", clay: "name", "clay body": "name", colour: "name", color: "name",
  code: "code", number: "code", sku: "code", "#": "code",
  line: "line", series: "line", collection: "line",
};

function splitRow(line: string): string[] {
  const sep = line.includes("\t") ? "\t" : line.includes("|") ? "|" : ",";
  return line.split(sep).map((cell) => cell.trim().replace(/^"(.*)"$/, "$1").replace(/\s+/g, " "));
}

/** Parses pasted text into rows. */
function parseRows(textValue: string, defaultBrand: string, defaultLine: string): Row[] {
  const lines = textValue.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  // Columns: from a header row if there is one, otherwise the default order.
  let columns: (keyof Row | null)[] = defaultBrand
    ? ["name", "code", "line"]
    : ["brand", "name", "code", "line"];
  const firstCells = splitRow(lines[0]).map((c) => c.toLowerCase());
  if (firstCells.some((c) => HEADER_NAMES[c] === "name")) {
    columns = firstCells.map((c) => HEADER_NAMES[c] ?? null);
    lines.shift();
  }

  return lines.map((l) => {
    const cells = splitRow(l);
    const row: Row = { brand: "", name: "", code: "", line: "" };
    columns.forEach((col, i) => {
      if (col && cells[i]) row[col] = cells[i];
    });
    row.brand ||= defaultBrand;
    row.line ||= defaultLine;
    return row;
  });
}

type NewRow = { brand: string; line: string; code: string; name: string; kind: string; cones: string[] };

/**
 * Adds rows to a catalog, creating brands as needed and skipping rows that
 * are already there or repeated in the list.
 */
async function insertRows(
  supabase: Supabase,
  catalog: CatalogKind,
  rows: NewRow[],
): Promise<{ added: number; skipped: number } | { error: string }> {
  const config = CATALOG[catalog];

  // Brands: read them all once, then add any new ones.
  const { data: brands, error: brandError } = await supabase.from("brands").select("id, name");
  if (brandError) return { error: "Couldn't read the brands. Please try again." };
  const brandIds = new Map(brands.map((b) => [b.name.toLowerCase(), b.id as string]));
  const newBrands = [...new Map(rows.map((r) => [r.brand.toLowerCase(), r.brand])).entries()]
    .filter(([key]) => !brandIds.has(key))
    .map(([, name]) => ({ name }));
  if (newBrands.length) {
    const { data: added, error } = await supabase.from("brands").insert(newBrands).select("id, name");
    if (error) return { error: "Couldn't add the new brands. Please try again." };
    for (const b of added) brandIds.set(b.name.toLowerCase(), b.id);
  }

  // What's already there. A row with a code matches on brand and code
  // (ignoring punctuation and leading zeros, so "CO-3" = "CO-03"); one without
  // a code matches on brand, line and name.
  const key = (b: string, line: string | null, name: string, code: string | null) => {
    const c = (code ?? "").toLowerCase().replace(/(?<![0-9])0+(?=[0-9])/g, "").replace(/[^a-z0-9]/g, "");
    return c ? `${b}\u0000#${c}` : [b, (line ?? "").toLowerCase(), name.toLowerCase()].join("\u0000");
  };
  const existing = new Set<string>();
  const ids = [...new Set(rows.map((r) => brandIds.get(r.brand.toLowerCase())!))];
  for (let from = 0; ; from += 1000) {
    const { data: page, error } = await supabase
      .from(config.table)
      .select("brand_id, line, name, code")
      .in("brand_id", ids)
      .order("id")
      .range(from, from + 999);
    if (error) return { error: "Couldn't read the catalog. Please try again." };
    for (const c of page) existing.add(key(c.brand_id, c.line, c.name, c.code));
    if (page.length < 1000) break;
  }

  const toInsert = [];
  for (const r of rows) {
    const b = brandIds.get(r.brand.toLowerCase())!;
    const k = key(b, r.line || null, r.name, r.code || null);
    if (existing.has(k)) continue;
    existing.add(k);
    toInsert.push({
      brand_id: b,
      name: r.name,
      code: r.code || null,
      line: r.line || null,
      kind: r.kind,
      cones: r.cones,
      status: "approved",
    });
  }

  for (let i = 0; i < toInsert.length; i += 500) {
    const { error } = await supabase.from(config.table).insert(toInsert.slice(i, i + 500));
    if (error) {
      return { error: `Added ${i} before an error stopped it. Try again: rows already added are skipped.` };
    }
  }
  return { added: toInsert.length, skipped: rows.length - toInsert.length };
}

export async function bulkAddCatalog(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await requireAdmin();
  const catalog = kindFrom(formData);
  const config = CATALOG[catalog];

  const defaultBrand = text(formData, "brand", 80);
  const defaultLine = text(formData, "line", 80);
  const kind = text(formData, "kind");
  const pasted = String(formData.get("rows") ?? "");
  const fields = { brand: defaultBrand, line: defaultLine, rows: pasted };

  if (!config.kinds.some((k) => k.value === kind)) return { error: "Pick a type.", fields };

  const rows = parseRows(pasted, defaultBrand, defaultLine);
  if (rows.length === 0) return { error: "Paste at least one row.", fields };
  if (rows.length > 2000) return { error: "Paste at most 2,000 rows at a time.", fields };

  const problems: string[] = [];
  rows.forEach((r, i) => {
    if (!r.brand) problems.push(`Row ${i + 1}: no brand`);
    else if (!r.name) problems.push(`Row ${i + 1}: no name`);
    else if (r.name.length > 120 || r.brand.length > 80 || r.line.length > 80 || r.code.length > 40) {
      problems.push(`Row ${i + 1}: too long`);
    }
  });
  if (problems.length) {
    return { error: `Nothing added. Fix these first: ${problems.slice(0, 5).join("; ")}${problems.length > 5 ? "…" : ""}`, fields };
  }

  const cones = pick(formData, "cones", CONES);
  const result = await insertRows(
    supabase,
    catalog,
    rows.map((r) => ({ ...r, kind, cones })),
  );
  if ("error" in result) return { error: result.error, fields };

  revalidatePath(`/admin/${catalog}`);
  const { added, skipped } = result;
  return {
    message: `Added ${added} ${added === 1 ? config.singular : config.plural}${skipped ? `, skipped ${skipped} already in the catalog` : ""}.`,
  };
}

// ---------------------------------------------------------------------------
// Private testing mode
// ---------------------------------------------------------------------------

export async function updateInviteCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await requireAdmin();
  const open = formData.get("intent") === "open";
  const code = text(formData, "invite_code", 40).toLowerCase();

  if (!open && code.length < 4) return { error: "Use at least 4 characters.", fields: { invite_code: code } };

  const { error } = await supabase
    .from("site_settings")
    .update({ invite_code: open ? null : code })
    .eq("id", true);
  if (error) return { error: "Couldn't save. Please try again." };

  revalidatePath("/", "layout");
  return {
    message: open
      ? "The Mudroom is open to everyone."
      : `Saved. New members need the code "${code}" to sign up.`,
  };
}

// ---------------------------------------------------------------------------
// Starter catalog: thousands of real glazes and clay bodies in one go
// ---------------------------------------------------------------------------

export async function importStarterCatalog(): Promise<FormState> {
  const supabase = await requireAdmin();
  const { default: starter } = await import("@/data/starter-catalog.json");
  type StarterRow = [string, string | null, string | null, string, string, string[]];
  const toRows = (rows: StarterRow[]): NewRow[] =>
    rows.map(([brand, line, code, name, kind, cones]) => ({
      brand, line: line ?? "", code: code ?? "", name, kind, cones,
    }));

  const glazes = await insertRows(supabase, "glazes", toRows(starter.glazes as StarterRow[]));
  if ("error" in glazes) return { error: glazes.error };
  const clays = await insertRows(supabase, "clays", toRows(starter.clays as StarterRow[]));
  if ("error" in clays) return { error: clays.error };

  revalidatePath("/admin", "layout");
  if (glazes.added + clays.added === 0) return { message: "Everything in the starter catalog is already here." };
  return {
    message: `Added ${glazes.added.toLocaleString()} glazes and ${clays.added.toLocaleString()} clay bodies.`,
  };
}

// ---------------------------------------------------------------------------
// Review: items members added with "I can't find it"
// ---------------------------------------------------------------------------

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function approveCatalogItem(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const catalog = kindFrom(formData);
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) redirect("/admin/review");
  await supabase.from(CATALOG[catalog].table).update({ status: "approved" }).eq("id", id);
  revalidatePath("/admin/review");
  redirect(`/admin/review?approved=1`);
}

export async function mergeCatalogItem(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const catalog = kindFrom(formData);
  const id = text(formData, "id");
  const into = text(formData, "into");
  if (!UUID_RE.test(id) || !UUID_RE.test(into) || id === into) redirect("/admin/review?merge_error=1");
  const { error } = await supabase.rpc("merge_catalog_item", {
    p_type: catalog === "glazes" ? "glaze" : "clay",
    p_from: id,
    p_into: into,
  });
  if (error) redirect("/admin/review?merge_error=1");
  revalidatePath("/admin/review");
  redirect(`/admin/review?merged=1`);
}

// ---------------------------------------------------------------------------
// Clay colours: tag clay bodies quickly, one tap per colour
// ---------------------------------------------------------------------------

export async function setClayColours(id: string, colours: string[]): Promise<{ colours: string[]; error?: string }> {
  const supabase = await requireAdmin();
  const clean = CLAY_COLOURS.filter((c) => colours.includes(c));
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { colours: clean, error: "Unknown clay body." };
  const { data, error } = await supabase.from("clay_bodies").update({ colours: clean }).eq("id", id).select("colours").single();
  if (error) return { colours: clean, error: "Couldn't save. Please try again." };
  // No revalidate: the row stays put so more colours can be ticked; the
  // "missing" list catches up on the next visit.
  return { colours: data.colours };
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

const REPORT_ACTIONS = ["dismiss", "mature", "hide", "handled"] as const;

/** Settle every open report about one thing. */
export async function resolveReports(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const kind = String(formData.get("kind"));
  const id = String(formData.get("id"));
  const action = String(formData.get("action"));
  if (!["project", "profile", "recipe", "collection"].includes(kind) || !(REPORT_ACTIONS as readonly string[]).includes(action)) {
    redirect("/admin/reports");
  }
  const { error } = await supabase.rpc("resolve_reports", { p_kind: kind, p_target: id, p_action: action });
  revalidatePath("/", "layout");
  redirect(`/admin/reports?done=${error ? "failed" : action}`);
}

/** Delete a reported project. */
export async function deleteReportedProject(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_delete_project", { p_project: String(formData.get("id")) });
  revalidatePath("/", "layout");
  redirect(`/admin/reports?done=${error ? "failed" : "deleted"}`);
}

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------

/** The team replies in a feedback conversation (the member gets a notification). */
export async function replyFeedback(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const id = String(formData.get("id"));
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const { data: claims } = await supabase.auth.getClaims();
  if (body) await supabase.from("feedback_messages").insert({ feedback_id: id, author_id: claims?.claims?.sub, body });
  revalidatePath("/", "layout");
  redirect(`/admin/feedback${formData.get("tab") === "done" ? "?tab=done" : ""}#f-${id}`);
}

/** Mark feedback done, or move it back to To do. */
export async function setFeedbackStatus(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const id = String(formData.get("id"));
  const status = formData.get("status") === "open" ? "open" : "done";
  await supabase.from("feedback").update({ status }).eq("id", id);
  revalidatePath("/", "layout");
  redirect(`/admin/feedback${status === "done" ? "?done=1" : "?tab=done&reopened=1"}`);
}

// ---------------------------------------------------------------------------
// Socials: mark a piece shared or rejected (or undo), so it's no longer suggested
// ---------------------------------------------------------------------------

export async function setSocialPick(formData: FormData): Promise<void> {
  const supabase = await requireAdmin();
  const id = String(formData.get("project_id") ?? "");
  const status = String(formData.get("status") ?? "");
  const tab = String(formData.get("tab") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (status === "shared" || status === "rejected") {
    await supabase.from("social_picks").upsert(
      { project_id: id, status, decided_by: user?.id ?? null, decided_at: new Date().toISOString() },
      { onConflict: "project_id" },
    );
  } else if (status === "undo") {
    await supabase.from("social_picks").delete().eq("project_id", id);
  }
  revalidatePath("/admin/socials");
  revalidatePath(`/projects/${id}`);
  const back = formData.get("back");
  if (back === "project") redirect(`/projects/${id}`);
  redirect(`/admin/socials${tab === "shared" || tab === "rejected" ? `?tab=${tab}` : ""}`);
}
