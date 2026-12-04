import Link from "next/link";
import { notFound } from "next/navigation";
import { getBrands } from "@/lib/catalog-server";
import { CATALOG, isCatalogKind } from "@/lib/catalog";
import { CatalogItemForm } from "@/components/admin/catalog-forms";

export default async function NewCatalogItem({ params }: PageProps<"/admin/[catalog]/new">) {
  const { catalog } = await params;
  if (!isCatalogKind(catalog)) notFound();
  const brands = await getBrands();

  return (
    <div className="max-w-2xl space-y-5">
      <Link href={`/admin/${catalog}`} className="text-sm text-muted hover:text-foreground">← {CATALOG[catalog].title}</Link>
      <h1 className="font-display text-3xl font-bold">Add a {CATALOG[catalog].singular}</h1>
      <div className="card">
        <CatalogItemForm catalog={catalog} brands={brands.map((b) => b.name)} />
      </div>
    </div>
  );
}
