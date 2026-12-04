"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { prepareImage } from "@/lib/image";
import { saveAvatarUrl } from "@/app/auth/actions";
import { Avatar } from "@/components/avatar";

export function AvatarUpload({
  userId,
  url,
  name,
}: {
  userId: string;
  url: string | null;
  name: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await prepareImage(file, { maxSize: 512, square: true });
      const supabase = createClient();
      const path = `${userId}/avatar-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) throw new Error("Upload failed. Please try again.");

      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const result = await saveAvatarUrl(data.publicUrl);
      if (result.error) throw new Error(result.error);

      // Best effort: remove older avatar files.
      const { data: files } = await supabase.storage.from("avatars").list(userId);
      const old = (files ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== path);
      if (old.length) await supabase.storage.from("avatars").remove(old);

      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function onRemove() {
    setBusy(true);
    setError(null);
    const result = await saveAvatarUrl(null);
    if (result.error) setError(result.error);
    setBusy(false);
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar url={url} name={name} size={72} />
      <div className="space-y-1">
        <div className="flex gap-2">
          <button type="button" className="btn-secondary px-3 py-1.5 text-sm" disabled={busy}
            onClick={() => input.current?.click()}>
            {busy ? "Uploading…" : url ? "Change photo" : "Add photo"}
          </button>
          {url && (
            <button type="button" className="px-2 text-sm text-muted hover:text-foreground"
              disabled={busy} onClick={onRemove}>
              Remove
            </button>
          )}
        </div>
        <p className="field-hint">Location data is removed from photos before upload.</p>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}
