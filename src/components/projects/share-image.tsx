"use client";

import { useEffect, useState } from "react";

/**
 * "Share to socials": makes the piece's social media picture, shows it, and opens
 * the phone's share sheet (Instagram, Facebook, Messages...) with it ready to
 * post. Where sharing files isn't possible (most computers), it downloads.
 */
export function ShareImage({ projectId, fileName, caption }: { projectId: string; fileName: string; caption: string }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Make the picture when the panel opens, so the share button works in one tap.
  useEffect(() => {
    if (!open || file) return;
    let gone = false;
    fetch(`/projects/${projectId}/share-image`)
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        const blob = await res.blob();
        if (gone) return;
        setFile(new File([blob], fileName, { type: "image/png" }));
        setUrl(URL.createObjectURL(blob));
      })
      .catch(() => !gone && setError("Couldn't make the picture. Please try again."));
    return () => { gone = true; };
  }, [open, file, projectId, fileName]);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const canShare = typeof navigator !== "undefined" && !!file && !!navigator.canShare?.({ files: [file] });

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* not allowed: the caption is still on screen to copy by hand */ }
  }

  async function share() {
    if (!file) return;
    // The picture goes on its own: with any text attached, phones leave Instagram
    // and Facebook out of the share sheet. The caption goes on the clipboard to paste.
    await copyCaption();
    try {
      await navigator.share({ files: [file] });
    } catch { /* closed the share sheet */ }
  }

  if (!open) {
    return (
      <button type="button" className="btn-secondary text-sm" onClick={() => setOpen(true)} data-share-image>
        Share to socials
      </button>
    );
  }

  return (
    <div className="w-full space-y-3 rounded-2xl border border-line bg-surface p-4" data-share-panel>
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-lg font-bold">Share this piece</p>
        <button type="button" className="text-sm text-muted hover:text-foreground" onClick={() => setOpen(false)}>Close</button>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a picture made on the fly
        <img src={url} alt="The picture to share" className="mx-auto w-full max-w-xs rounded-xl border border-line" data-share-preview />
      ) : (
        <div className="mx-auto flex aspect-[4/5] w-full max-w-xs items-center justify-center rounded-xl bg-brand-soft text-sm text-muted">
          Making the picture…
        </div>
      )}
      {file && (
        <div className="flex flex-wrap gap-2">
          {canShare && <button type="button" className="btn-primary text-sm" onClick={share}>Share…</button>}
          {url && <a href={url} download={fileName} className={canShare ? "btn-secondary text-sm" : "btn-primary text-sm"}>Save the picture</a>}
        </div>
      )}
      <div className="space-y-1.5">
        <p className="text-xs text-muted">
          {canShare
            ? "Share… opens your apps (Instagram, Facebook, Messages…) with the picture ready. The caption below is copied too: paste it into your post."
            : "Save the picture, then post it from your phone or computer. Here's a caption to go with it:"}
        </p>
        <p className="whitespace-pre-line rounded-lg bg-brand-soft px-3 py-2 text-sm" data-share-caption>{caption}</p>
        <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={copyCaption}>
          <span aria-live="polite">{copied ? "✓ Caption copied" : "Copy caption"}</span>
        </button>
      </div>
    </div>
  );
}
