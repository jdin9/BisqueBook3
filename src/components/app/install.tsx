"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

/** Chrome and Edge's install prompt event (not in TypeScript's DOM types). */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export type Platform = "ios" | "android" | "in-app-browser" | "desktop";

export function detectPlatform(ua: string, touchMac = false): Platform {
  if (/FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua)) return "in-app-browser";
  if (/iPhone|iPad|iPod/.test(ua) || touchMac) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

type State = { ready: boolean; installed: boolean; canPrompt: boolean; platform: Platform };
const SERVER: State = { ready: false, installed: false, canPrompt: false, platform: "desktop" };
let cached: State = SERVER;

function snapshot(): State {
  const next: State = {
    ready: true,
    installed: isStandalone(),
    canPrompt: !!deferred,
    platform: detectPlatform(navigator.userAgent, navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
  };
  if (next.installed !== cached.installed || next.canPrompt !== cached.canPrompt || next.platform !== cached.platform || !cached.ready) cached = next;
  return cached;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Whether the Mudroom is running as the installed app, and how it can be installed here. */
export function useInstall() {
  const state = useSyncExternalStore(subscribe, snapshot, () => SERVER);
  async function install() {
    if (!deferred) return false;
    const e = deferred;
    deferred = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    notify();
    return outcome === "accepted";
  }
  return { ...state, install };
}

/** Mounted once in the layout: registers the service worker and keeps the install prompt for later. */
export function AppSetup() {
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); deferred = e as InstallPromptEvent; notify(); };
    const onInstalled = () => { deferred = null; notify(); };
    if (isStandalone()) document.documentElement.dataset.app = "installed";
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

/** In the installed app there's no browser back button, so the header gets one. */
export function AppBack() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === "/") return null;
  return (
    <button type="button" aria-label="Back"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="-ml-1 hidden shrink-0 rounded-full p-1 text-white/85 hover:bg-white/10 hover:text-white standalone:block">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
        <path d="m15 18-6-6 6-6" />
      </svg>
    </button>
  );
}

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline size-5 -translate-y-0.5" aria-label="Share" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12" /><path d="m8 7 4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

/** How to install on this device: a button where the browser allows it, steps otherwise. */
export function InstallSteps() {
  const { ready, installed, canPrompt, platform, install } = useInstall();
  const [done, setDone] = useState(false);
  if (!ready) return <div className="card h-40 animate-pulse" aria-hidden />;

  if (installed || done) {
    return (
      <div className="card space-y-2" data-install="installed">
        <p className="font-display text-xl font-bold">{installed ? "You're using the app 🎉" : "Installed 🎉"}</p>
        <p className="text-muted">{installed ? "This is the Mudroom app. Open it any time from your home screen." : "Find the Mudroom on your home screen or in your apps."}</p>
      </div>
    );
  }

  if (canPrompt) {
    return (
      <div className="card space-y-3" data-install="prompt">
        <p className="text-muted">Adds the Mudroom to your {platform === "desktop" ? "computer" : "home screen"}, so it opens like any other app.</p>
        <button type="button" className="btn-primary" onClick={async () => setDone(await install())}>Install the app</button>
      </div>
    );
  }

  return (
    <div className="card space-y-4" data-install={platform}>
      {platform === "ios" && (
        <>
          <ol className="list-decimal space-y-3 pl-5">
            <li>Tap the Share button <ShareIcon /> at the bottom of Safari (at the top on an iPad, or in Chrome&apos;s address bar).</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong>. The Mudroom is now on your home screen.</li>
          </ol>
          <p className="text-sm text-muted">Don&apos;t see &ldquo;Add to Home Screen&rdquo;? Tap <strong>Edit Actions</strong> at the bottom of that list to add it.</p>
        </>
      )}
      {platform === "android" && (
        <ol className="list-decimal space-y-3 pl-5">
          <li>Tap the menu <strong>⋮</strong> at the top right of Chrome.</li>
          <li>Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>).</li>
          <li>Tap <strong>Install</strong>. The Mudroom is now with your apps.</li>
        </ol>
      )}
      {platform === "in-app-browser" && (
        <p>This page opened inside another app, which can&apos;t install it. Open it in Safari (iPhone) or Chrome (Android) using the menu at the top, then come back to this page.</p>
      )}
      {platform === "desktop" && (
        <>
          <p>The app is made for phones. Open <strong>mudroom.4pottery.ca/app</strong> on your phone to install it.</p>
          <p className="text-sm text-muted">On a computer, Chrome and Edge can install it too: look for the install icon at the right of the address bar.</p>
        </>
      )}
    </div>
  );
}

const DISMISSED = "mudroom-install-dismissed";

/** A one-time nudge on phones, for people not using the app yet. */
export function InstallBanner() {
  const { ready, installed, platform } = useInstall();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    // Read after mount: localStorage isn't available on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(localStorage.getItem(DISMISSED) === "1");
  }, []);
  if (!ready || installed || hidden || (platform !== "ios" && platform !== "android")) return null;
  const dismiss = () => { localStorage.setItem(DISMISSED, "1"); setHidden(true); };
  return (
    <div className="card flex items-center gap-3 py-3" data-install-banner>
      <span className="text-2xl" aria-hidden>📲</span>
      <p className="min-w-0 flex-1 text-sm"><strong>Get the app.</strong> Add the Mudroom to your home screen. It takes a few seconds.</p>
      <Link href="/app" onClick={dismiss} className="btn-primary shrink-0 px-4 py-2 text-sm">How</Link>
      <button type="button" onClick={dismiss} aria-label="Not now" className="shrink-0 rounded-full p-1.5 text-muted hover:bg-brand-soft hover:text-foreground">✕</button>
    </div>
  );
}
