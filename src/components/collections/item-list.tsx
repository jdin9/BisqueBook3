import Link from "next/link";
import { UnverifiedTag } from "@/components/projects/catalog-picker";
import { catalogHref } from "@/lib/catalog";
import { removeItem, setItemRetired } from "@/app/collections/actions";
import type { CollectionItem } from "@/lib/collections";

/** A collection's glazes or clay bodies, grouped by brand. */
export function ItemList({
  collectionId,
  type,
  items,
  canEdit,
}: {
  collectionId: string;
  type: "glazes" | "clays";
  items: CollectionItem[];
  canEdit: boolean;
}) {
  const byBrand = new Map<string, CollectionItem[]>();
  for (const item of items) byBrand.set(item.brand, [...(byBrand.get(item.brand) ?? []), item]);

  return (
    <div className="space-y-5">
      {[...byBrand.entries()].map(([brand, list]) => (
        <div key={brand}>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
            {brand} <span className="font-normal">· {list.length}</span>
          </h3>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {list.map((item) => (
              <li key={item.id} className={`flex items-center gap-3 px-4 py-2.5 ${item.retired ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate">
                    {item.code && <span className="mr-2 font-mono text-xs text-muted">{item.code}</span>}
                    <Link href={catalogHref(type, item)} className="font-medium hover:underline">{item.name}</Link>
                    {item.kind === "underglaze" && <span className="ml-2 text-xs text-muted">underglaze</span>}
                    {item.unverified && <UnverifiedTag />}
                  </p>
                  {(item.line || item.retired || item.discontinued) && (
                    <p className="truncate text-xs text-muted">
                      {[item.line, item.retired && "Retired from this collection", item.discontinued && "Discontinued by the maker"]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                {canEdit && (
                  <div className="flex shrink-0 items-center gap-1">
                    <form action={setItemRetired}>
                      <input type="hidden" name="collection_id" value={collectionId} />
                      <input type="hidden" name="type" value={type} />
                      <input type="hidden" name="item_id" value={item.id} />
                      <input type="hidden" name="retired" value={item.retired ? "false" : "true"} />
                      <button className="rounded-full px-2.5 py-1 text-xs text-muted hover:bg-background hover:text-foreground"
                        title={item.retired ? "Back on the shelf" : "No longer on the shelf; stays on old projects"}>
                        {item.retired ? "Restore" : "Retire"}
                      </button>
                    </form>
                    <form action={removeItem}>
                      <input type="hidden" name="collection_id" value={collectionId} />
                      <input type="hidden" name="type" value={type} />
                      <input type="hidden" name="item_id" value={item.id} />
                      <button aria-label={`Remove ${item.name}`} title="Remove (added by mistake)"
                        className="rounded-full px-2 py-1 text-sm text-muted hover:bg-red-50 hover:text-red-700">
                        ×
                      </button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
