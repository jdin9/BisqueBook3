import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBrands } from "@/lib/catalog-server";
import { CATALOG, isCatalogKind, type CatalogItem } from "@/lib/catalog";
import { CatalogItemForm } from "@/components/admin/catalog-forms";
import { approveCatalogItem, deleteCatalogItem } from "@/app/admin/actions";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function EditCatalogItem({ params, searchParams }: PageProps<"/admin/[catalog]/[id]">) {
  const { catalog, id } = await params;
  const sp = await searchParams;
  const inUse = sp.in_use === "1";
  if (!isCatalogKind(catalog) || !UUID.test(id)) notFound();
  const config = CATALOG[catalog];

  const supabase = await createClient();
  const [{ data }, brands] = await Promise.all([
    supabase.from(config.table).select("*, brands(name)").eq("id", id).maybeSingle(),
    getBrands(),
  ]);
  if (!data) notFound();
  const item = data as unknown as CatalogItem;

  return (
    <div className="max-w-2xl space-y-5">
      <Link href={`/admin/${catalog}`} className="text-sm text-muted hover:text-foreground">← {config.title}</Link>
      <h1 className="font-display text-3xl font-bold">{[item.code, item.name].filter(Boolean).join(" ")}</h1>
      <Link href={`/${catalog}/${item.id}`} className="inline-block text-sm font-semibold text-brand hover:underline">View its public page →</Link>
      {sp.saved && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      {item.status === "pending" && (
        <form action={approveCatalogItem} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gold/20 px-3 py-2 text-sm">
          <input type="hidden" name="catalog" value={catalog} />
          <input type="hidden" name="id" value={item.id} />
          <span>Added by a member and not yet checked. Save any fixes first, then approve it.</span>
          <button className="btn-primary text-sm">Approve</button>
        </form>
      )}
      {inUse && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          This is used in someone&apos;s project, so it can&apos;t be deleted. Mark it discontinued instead.
        </p>
      )}
      <div className="card">
        <CatalogItemForm catalog={catalog} brands={brands.map((b) => b.name)} item={item} />
      </div>
      <form action={deleteCatalogItem} className="card flex flex-wrap items-center justify-between gap-3">
        <input type="hidden" name="catalog" value={catalog} />
        <input type="hidden" name="id" value={item.id} />
        <p className="text-sm text-muted">
          Added by mistake? Delete it. If it was a real product that&apos;s no longer made, mark it
          discontinued instead.
        </p>
        <button className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
          Delete
        </button>
      </form>
    </div>
  );
}
