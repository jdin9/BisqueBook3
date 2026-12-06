import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { myFolders } from "@/lib/saved";
import { createFolder } from "./actions";

export const metadata: Metadata = { title: "Saved" };

export default async function Saved({ searchParams }: PageProps<"/saved">) {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect("/sign-in?next=/saved");
  const [folders, sp] = await Promise.all([myFolders(viewer.id), searchParams]);
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="space-y-8">
      <section>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Saved</h1>
        <p className="mt-1 max-w-prose text-muted">
          Combinations you want to try. Tap the ♡ on any piece in the catalogue to save it to &ldquo;Try later&rdquo;,
          or into a folder of your own. Only you can see these.
        </p>
      </section>

      {sp.deleted && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Folder deleted.</p>}

      {folders.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">Nothing saved yet</p>
          <p className="text-sm text-muted">Find something you&apos;d like to make in the catalogue and tap its ♡.</p>
          <Link href="/catalogue" className="btn-primary mt-2 text-sm">Browse the catalogue</Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {folders.map((f) => (
            <li key={f.id}>
              <Link href={`/saved/${f.id}`} className="group block">
                <div className="aspect-square overflow-hidden rounded-2xl bg-brand-soft">
                  {f.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element -- storage URLs
                    <img src={f.cover} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-[1.02]" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-3xl text-brand/40" aria-hidden>♡</span>
                  )}
                </div>
                <p className="mt-2 truncate font-medium group-hover:underline">{f.name}</p>
                <p className="text-xs text-muted">{f.count === 1 ? "1 piece" : `${f.count} pieces`}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form action={createFolder} className="card max-w-md space-y-3">
        <label htmlFor="name" className="field-label">New folder</label>
        <div className="flex gap-2">
          <input id="name" name="name" required maxLength={60} className="field-input min-w-0 flex-1" placeholder="e.g. Mugs, Christmas market" />
          <button className="btn-primary shrink-0">Make folder</button>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </form>
    </div>
  );
}
