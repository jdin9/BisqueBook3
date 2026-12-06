"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * The guided tour: walks through the real pages, highlighting one thing at a
 * time with a short note and Back / Next. Where it's up to is kept for the
 * browser tab, so it survives moving between pages.
 */

type Step = { path: string; target?: string; title: string; body: string };

const MEMBER: Step[] = [
  { path: "/", title: "Welcome to the Mudroom", body: "A quick walk through the site, about a minute. Use Next and Back, or End tour to leave at any time." },
  { path: "/", target: "[data-tour=menu]", title: "The menu", body: "Everything lives in here. On a computer, Catalogue, Projects and Firing are also right in the bar." },
  { path: "/", target: "[data-tour=notifications]", title: "Notifications", body: "The bell lights up when your studio puts your piece in the kiln or fires it, reports a problem, or when someone follows you, saves your work or suggests a glaze." },
  { path: "/catalogue", target: "main h1", title: "The catalogue", body: "Every piece shared in the Mudroom, with the glazes, layers and firing behind it. Tap any piece to see how it was made." },
  { path: "/catalogue", target: "[data-tour=catalogue-filters]", title: "Find what you can make", body: "Search and filter by glaze, cone, firing or result, or narrow it down to the glazes in your collections." },
  { path: "/projects", target: "[data-tour=new-project]", title: "Log your pieces", body: "Start a project for each piece. Add every glaze layer and firing, with photos, as they happen. The last photo becomes its main photo." },
  { path: "/projects", target: "main h1", title: "Ready to fire", body: "When a piece is ready to go in the kiln, open it and tap “Ready to fire”. Your studio sees it at the top of the list when they load." },
  { path: "/collections", target: "[data-tour=new-collection]", title: "Collections", body: "A collection is a set of glazes and clays, like your studio's shelf or your own kit. Join the ones you use, or start your own." },
  { path: "/collections", target: "[data-tour=join]", title: "Join your studio", body: "Got a code or a QR poster from your studio? Join here. Studios share their glazes and fire members' pieces together." },
  { path: "/firing", target: "main h1", title: "Firing", body: "Your studios' kiln loads, and your pieces waiting to be fired. Owners and managers load the kiln, keep the firing log (switches, temperatures, shut-off), note any problems, and watch each kiln's health over time." },
  { path: "/following", target: "main h1", title: "Following", body: "Follow potters whose work you like. Their new pieces show up here and on your home page." },
  { path: "/saved", target: "main h1", title: "Saved", body: "Tap the heart on any piece to save it, and sort what you save into folders." },
  { path: "/feedback", target: "main h1", title: "Feedback and contact", body: "Tell us what you'd like the Mudroom to do, a setting you wish it had, or anything that isn't working. Our replies show up here and in your notifications." },
  { path: "/settings", target: "[data-tour=profile]", title: "Your settings", body: "Your photo and name, and the defaults that fill in when you log a firing." },
  { path: "/tutorial", title: "That's the tour!", body: "You can take it again any time from Tutorial in the menu. Happy potting." },
];

const VISITOR: Step[] = [
  MEMBER[0],
  MEMBER[1],
  MEMBER[3],
  MEMBER[4],
  { path: "/collections", target: "main h1", title: "Collections and studios", body: "Sets of glazes and clays, like a studio's shelf. Join your studio with its code, and filter the catalogue to what you can make." },
  { path: "/tutorial", target: "[data-tour=sign-up]", title: "Log your own pieces", body: "With a free account you can log every piece from greenware to final firing, save favourites, follow potters and fire with your studio." },
];

const KEY = "mudroom-tour";
const EVENT = "mudroom-tour-change";

function read(): number | null {
  const v = typeof window === "undefined" ? null : window.sessionStorage.getItem(KEY);
  return v === null ? null : Number(v);
}
function write(n: number | null) {
  if (n === null) window.sessionStorage.removeItem(KEY);
  else window.sessionStorage.setItem(KEY, String(n));
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

/** The "Start the tour" button. */
export function StartTourButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return <button type="button" onClick={() => write(0)} className={className}>{children}</button>;
}

type Box = { top: number; left: number; width: number; height: number };

export function Tour({ signedIn }: { signedIn: boolean }) {
  const steps = signedIn ? MEMBER : VISITOR;
  const index = useSyncExternalStore(subscribe, read, () => null);
  const step = index !== null && index < steps.length ? steps[index] : null;
  const pathname = usePathname();
  const router = useRouter();
  const [box, setBox] = useState<Box | null>(null);
  const [found, setFound] = useState<string | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const here = step !== null && pathname === step.path;
  const key = step ? `${index}:${pathname}` : null;

  // Go to the step's page.
  useEffect(() => {
    if (step && pathname !== step.path) router.push(step.path);
  }, [step, pathname, router]);

  // Find what to highlight (pages render in a moment), bring it into view, and follow it.
  useEffect(() => {
    if (!step || !here) return;
    let el: Element | null = null;
    let tries = 0;
    let raf = 0;
    const measure = () => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      setBox(r.width && r.height ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
    };
    const look = () => {
      el = step.target ? document.querySelector(step.target) : null;
      const visible = el && el.getBoundingClientRect().width > 0;
      if (step.target && !visible && tries++ < 30) { raf = window.setTimeout(look, 100); return; }
      if (!visible) el = null;
      if (el) el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
      measure();
      setFound(key);
    };
    look();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.clearTimeout(raf); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [step, here, key]);

  const ready = here && found === key;
  useEffect(() => { if (ready) next.current?.focus(); }, [ready]);

  const end = useCallback(() => { write(null); setBox(null); }, []);
  const go = useCallback((n: number) => {
    setFound(null);
    setBox(null);
    if (n >= steps.length) end(); else write(Math.max(0, n));
  }, [steps.length, end]);

  useEffect(() => {
    if (!step) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
      if (e.key === "ArrowRight") go((index ?? 0) + 1);
      if (e.key === "ArrowLeft" && index) go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, index, go, end]);

  if (!step || index === null || !ready) return null;

  // The note sits below what it points at, or above it when that's low on the screen.
  const pad = 6;
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const width = Math.min(360, vw - 24);
  const style: React.CSSProperties = box
    ? {
        width,
        left: Math.min(Math.max(12, box.left + box.width / 2 - width / 2), vw - width - 12),
        ...(box.top + box.height / 2 < vh * 0.55 ? { top: box.top + box.height + pad + 10 } : { bottom: vh - box.top + pad + 10 }),
      }
    : { width, left: (vw - width) / 2, top: Math.max(24, vh * 0.3) };
  const last = index === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 print:hidden" data-tour-overlay>
      {box ? (
        <div aria-hidden className="pointer-events-none fixed rounded-xl ring-2 ring-gold transition-all duration-200"
          style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2, boxShadow: "0 0 0 9999px rgba(10, 15, 14, 0.55)" }} />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-[rgba(10,15,14,0.55)]" />
      )}
      <div role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body"
        className="fixed rounded-2xl border border-line bg-surface p-4 text-foreground shadow-2xl" style={style}>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{index + 1} of {steps.length}</p>
        <h2 id="tour-title" className="mt-1 font-display text-lg font-bold">{step.title}</h2>
        <p id="tour-body" className="mt-1 text-sm text-muted">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" onClick={end} className="text-sm text-muted hover:text-foreground">{last ? "Close" : "End tour"}</button>
          <div className="flex gap-2">
            {index > 0 && <button type="button" onClick={() => go(index - 1)} className="btn-secondary px-3 py-1.5 text-sm">Back</button>}
            <button ref={next} type="button" onClick={() => go(index + 1)} className="btn-primary px-4 py-1.5 text-sm">{last ? "Done" : "Next"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
