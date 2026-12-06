"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { newFolderWith, quickSave, setSaved, type SaveResult } from "@/app/saved/actions";

type Folder = { id: string; name: string };

/**
 * The heart on a result. Tapping it saves the result to "Try later" and opens
 * a menu to choose other folders or make a new one. Visitors are asked to join.
 */
export function SaveButton({
  stepId,
  folders: initialFolders,
  savedIn: initialSavedIn,
  signedIn,
}: {
  stepId: string;
  folders: Folder[];
  savedIn: string[];
  signedIn: boolean;
}) {
  const router = useRouter();
  const [folders, setFolders] = useState(initialFolders);
  const [savedIn, setSavedIn] = useState(initialSavedIn);
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const saved = savedIn.length > 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const heart = (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2}>
      <path strokeLinejoin="round" d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
    </svg>
  );
  const btn = `flex size-9 items-center justify-center rounded-full bg-surface/90 shadow-sm transition hover:scale-105 ${saved ? "text-red-600" : "text-brand-dark"}`;

  if (!signedIn) {
    return (
      <Link href="/sign-up" className={btn} aria-label="Save this (join to save)" title="Join to save it for later">
        {heart}
      </Link>
    );
  }

  function apply(r: SaveResult) {
    setFolders(r.folders);
    setSavedIn(r.savedIn);
    setError(r.error);
  }

  function tap() {
    if (open) return setOpen(false);
    setOpen(true);
    setError(undefined);
    if (!saved) start(async () => apply(await quickSave(stepId)));
  }

  function toggle(folderId: string, on: boolean) {
    setSavedIn((s) => (on ? [...s, folderId] : s.filter((x) => x !== folderId)));
    start(async () => apply(await setSaved(stepId, folderId, on)));
  }

  function create(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await newFolderWith(stepId, name);
      apply(r);
      if (!r.error) {
        setName("");
        setNaming(false);
        router.refresh();
      }
    });
  }

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={tap} className={btn} aria-expanded={open} aria-haspopup="dialog"
        aria-label={saved ? "Saved. Choose folders" : "Save for later"}>
        {heart}
      </button>
      {open && (
        <div role="dialog" aria-label="Save to folders"
          className="z-30 space-y-2 rounded-xl border border-line bg-surface p-3 text-sm shadow-lg max-sm:fixed max-sm:inset-x-3 max-sm:bottom-3 sm:absolute sm:right-0 sm:top-11 sm:w-60">
          <p className="font-semibold">{pending && !folders.length ? "Saving…" : saved ? "Saved to" : "Save to"}</p>
          <ul className="max-h-52 space-y-1 overflow-y-auto">
            {folders.map((f) => (
              <li key={f.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 hover:bg-brand-soft">
                  <input type="checkbox" className="size-4 accent-[var(--color-brand)]" checked={savedIn.includes(f.id)}
                    onChange={(e) => toggle(f.id, e.target.checked)} />
                  <span className="truncate">{f.name}</span>
                </label>
              </li>
            ))}
          </ul>
          {naming ? (
            <form onSubmit={create} className="flex gap-1.5">
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
                className="field-input min-w-0 flex-1 px-2 py-1 text-sm" placeholder="Folder name" aria-label="New folder name" />
              <button type="submit" disabled={pending} className="btn-primary px-3 py-1 text-sm">Add</button>
            </form>
          ) : (
            <button type="button" onClick={() => setNaming(true)} className="font-semibold text-brand hover:underline">+ New folder</button>
          )}
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          <Link href="/saved" className="block border-t border-line pt-2 text-xs text-muted hover:text-foreground">See everything you&apos;ve saved →</Link>
        </div>
      )}
    </div>
  );
}
