import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCatalogItem } from "@/lib/catalog-pages";
import { shortLabel } from "@/lib/catalog";
import { CatalogItemPage } from "@/components/catalog/item-page";

export async function generateMetadata({ params }: PageProps<"/clays/[id]">): Promise<Metadata> {
  const item = await getCatalogItem("clays", (await params).id);
  return item ? { title: shortLabel(item), description: `Pieces potters have made with ${shortLabel(item)}, what it's layered with, and ratings.` } : {};
}

export default async function Page({ params, searchParams }: PageProps<"/clays/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const item = await getCatalogItem("clays", id);
  if (!item || item.status === "rejected") notFound();
  if (item.recipe_owner) redirect(`/recipes/${item.id}`);
  return <CatalogItemPage type="clays" item={item} sp={sp} />;
}
