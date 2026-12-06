import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getFolder, saveInfo } from "@/lib/saved";
import { resultsByStep } from "@/lib/projects";
import { ResultCard } from "@/components/projects/result-card";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteFolder, renameFolder } from "../actions";

export const metadata: Metadata = { title: "Saved" };

export default async function SavedFolder({ params, searchParams }: PageProps<"/saved/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const viewer = await getCurrentProfile();
  if (!viewer) redirect(`/sign-in?next=/saved/${id}`);
  const folder = await getFolder(viewer.id, id);
  if (!folder) notFound();
  const [results, save] = await Promise.all([resultsByStep(folder.stepIds), saveInfo(viewer.id, folder.stepIds)]);
  const gone = folder.stepIds.length - results.length;
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="space-y-6">
      <section>
        <Link href="/saved" className="text-sm text-muted hover:text-foreground">← Saved</Link>
        <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">{folder.name}</h1>
        <p className="mt-1 text-muted">{results.length === 1 ? "1 piece" : `${results.length} pieces`}</p>
      </section>

      {sp.renamed && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Folder renamed.</p>}

      {results.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">This folder is empty</p>
          <p className="text-sm text-muted">Tap the ♡ on a piece in the catalogue and tick this folder.</p>
          <Link href="/catalogue" className="btn-primary mt-2 text-sm">Browse the catalogue</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {results.map((r) => <ResultCard key={r.stepId} r={r} save={save} />)}
        </div>
      )}
      {gone > 0 && (
        <p className="text-sm text-muted">
          {gone === 1 ? "1 saved piece is" : `${gone} saved pieces are`} no longer shared by the potter.
        </p>
      )}

      <details className="card max-w-md" open={!!error}>
        <summary className="cursor-pointer font-semibold">Rename or delete this folder</summary>
        <form action={renameFolder} className="mt-4 space-y-2">
          <input type="hidden" name="id" value={folder.id} />
          <label htmlFor="name" className="field-label">Name</label>
          <div className="flex gap-2">
            <input id="name" name="name" required maxLength={60} defaultValue={folder.name} className="field-input min-w-0 flex-1" />
            <button className="btn-secondary shrink-0">Rename</button>
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </form>
        <form action={deleteFolder} className="mt-4 border-t border-line pt-4">
          <input type="hidden" name="id" value={folder.id} />
          <ConfirmButton message={`Delete "${folder.name}"? The pieces stay in the catalogue; they're only removed from this folder.`}
            className="text-sm font-semibold text-red-700 hover:underline">
            Delete folder
          </ConfirmButton>
        </form>
      </details>
    </div>
  );
}
