"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addItem } from "@/app/collections/actions";
import { AddMissing, type PickerItem } from "@/components/projects/catalog-picker";
import { shortLabel } from "@/lib/catalog";

type Brand = { id: string; name: string };

/** "Can't find it?" on a collection's add page: add the missing item, then put it on the shelf. */
export function AddMissingToCollection({
  collectionId,
  type,
  brands,
  query,
}: {
  collectionId: string;
  type: "glazes" | "clays";
  brands: Brand[];
  query: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function onAdded(item: PickerItem) {
    const fd = new FormData();
    fd.set("collection_id", collectionId);
    fd.set("type", type);
    fd.set("item_id", item.id);
    try {
      await addItem(fd);
      setAdded((prev) => [...prev, shortLabel(item)]);
      setOpen(false);
      setError(null);
      router.refresh();
    } catch {
      setError("It was added to the catalog, but not to the collection. Search for it above and tap Add.");
    }
  }

  return (
    <div className="card space-y-3">
      {added.map((a) => (
        <p key={a} role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Added {a} to the collection.{" "}
          <Link href={`/collections/${collectionId}`} className="font-semibold underline">See the collection</Link>
        </p>
      ))}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {open ? (
        <AddMissing key={added.length} type={type} brands={brands} query={query} onAdded={onAdded} onCancel={() => setOpen(false)}
          submitLabel={{ product: "Add to the collection", recipe: "Save recipe and add it" }} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            <span className="font-semibold">Can&apos;t find it?</span>{" "}
            <span className="text-muted">
              Add {type === "glazes" ? "a glaze, underglaze or your own recipe" : "a clay body"} that isn&apos;t in the catalog yet.
            </span>
          </p>
          <button type="button" onClick={() => setOpen(true)} className="btn-secondary text-sm">
            Add {type === "glazes" ? "a missing glaze" : "a missing clay body"}
          </button>
        </div>
      )}
    </div>
  );
}
