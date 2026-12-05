"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { prepareImage } from "@/lib/image";
import { MAX_PHOTOS_PER_STEP, PHOTO_BUCKET } from "@/lib/project-options";

type Item = { key: string; preview: string; path?: string; error?: string };
type Existing = { id: string; url: string };

/**
 * Photo picker for a step. Photos are resized and stripped of location data
 * in the browser, uploaded straight away, and their paths sent with the form.
 */
export function PhotoField({
  userId,
  existing = [],
  label = "Photos",
  hint,
}: {
  userId: string;
  existing?: Existing[];
  label?: string;
  hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const kept = existing.filter((e) => !removed.includes(e.id));
  const room = MAX_PHOTOS_PER_STEP - kept.length - items.length;
  const uploading = items.some((i) => !i.path && !i.error);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const supabase = createClient();
    const chosen = [...files].slice(0, Math.max(0, room));
    const fresh = chosen.map((f) => ({ key: crypto.randomUUID(), preview: URL.createObjectURL(f) }));
    setItems((prev) => [...prev, ...fresh]);
    if (input.current) input.current.value = "";

    await Promise.all(
      chosen.map(async (file, i) => {
        const { key } = fresh[i];
        let blob: Blob;
        try {
          blob = await prepareImage(file, { maxSize: 1600 });
        } catch {
          setItems((prev) => prev.map((it) => (it.key === key ? { ...it, error: "Couldn't read this photo" } : it)));
          return;
        }
        // Show what will actually be uploaded (HEIC photos can't be previewed as-is).
        const preview = URL.createObjectURL(blob);
        setItems((prev) => prev.map((it) => (it.key === key ? { ...it, preview } : it)));
        try {
          const path = `${userId}/${crypto.randomUUID()}.jpg`;
          const { error } = await supabase.storage
            .from(PHOTO_BUCKET)
            .upload(path, blob, { contentType: "image/jpeg", upsert: false });
          if (error) throw error;
          setItems((prev) => prev.map((it) => (it.key === key ? { ...it, path } : it)));
        } catch {
          setItems((prev) => prev.map((it) => (it.key === key ? { ...it, error: "Upload failed" } : it)));
        }
      }),
    );
  }

  function remove(item: Item) {
    setItems((prev) => prev.filter((it) => it.key !== item.key));
    if (item.path) void createClient().storage.from(PHOTO_BUCKET).remove([item.path]);
  }

  const paths = items.flatMap((i) => (i.path ? [i.path] : []));

  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {kept.map((e) => (
          <Thumb key={e.id} src={e.url} onRemove={() => setRemoved((r) => [...r, e.id])} />
        ))}
        {items.map((it) => (
          <Thumb key={it.key} src={it.preview} busy={!it.path && !it.error} error={it.error} onRemove={() => remove(it)} />
        ))}
        {room > 0 && (
          <button type="button" onClick={() => input.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-surface text-sm text-muted transition hover:border-brand hover:text-brand">
            <span className="text-2xl leading-none" aria-hidden>＋</span>
            Add photo
          </button>
        )}
      </div>
      <p className="field-hint">{hint ?? "Take one now or pick from your library."} Location data is removed before upload.</p>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
      <input type="hidden" name="photos" value={JSON.stringify(paths)} />
      {removed.map((id) => <input key={id} type="hidden" name="remove_photo" value={id} />)}
      {uploading && <input type="hidden" name="uploading" value="1" />}
    </div>
  );
}

function Thumb({ src, busy, error, onRemove }: { src: string; busy?: boolean; error?: string; onRemove: () => void }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-line">
      {/* eslint-disable-next-line @next/next/no-img-element -- local previews and storage URLs */}
      <img src={src} alt="" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
        onLoad={(e) => { e.currentTarget.style.visibility = ""; }}
        className={`size-full object-cover ${busy ? "opacity-50" : ""}`} />
      {busy && <span className="absolute inset-x-0 bottom-0 bg-black/50 py-0.5 text-center text-xs text-white">Uploading…</span>}
      {error && <span className="absolute inset-x-0 bottom-0 bg-red-700/80 py-0.5 text-center text-xs text-white">{error}</span>}
      <button type="button" onClick={onRemove} aria-label="Remove photo"
        className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80">
        ×
      </button>
    </div>
  );
}
