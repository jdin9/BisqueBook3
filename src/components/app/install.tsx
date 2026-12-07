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

const Icon = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <svg viewBox="0 0 24 24" className="mx-0.5 inline size-5 -translate-y-0.5" role="img" aria-label={label} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const ShareIcon = () => <Icon label="Share"><path d="M12 3v12" /><path d="m8 7 4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></Icon>;
const MoreIcon = () => <Icon label="More (•••)"><circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="19" cy="12" r="1.2" fill="currentColor" /></Icon>;

function IphoneSteps() {
  return (
    <div className="space-y-3" data-steps="ios">
      <ol className="list-decimal space-y-3 pl-5">
        <li>Open <strong>mudroom.4pottery.ca</strong> in <strong>Safari</strong> (Chrome works too).</li>
        <li>
          Tap <MoreIcon /> at the bottom right, then <strong>Share</strong> <ShareIcon />
          <span className="block text-sm text-muted">On older iPhones, tap the Share button <ShareIcon /> at the bottom of the screen. On an iPad it&apos;s at the top.</span>
        </li>
        <li>
          Tap <strong>Add to Home Screen</strong>.
          <span className="block text-sm text-muted">Don&apos;t see it? Tap <strong>View More</strong> (or scroll down) to find it.</span>
        </li>
        <li>Leave <strong>Open as Web App</strong> on if you see it, then tap <strong>Add</strong>.</li>
      </ol>
      <p className="text-sm text-muted">The Mudroom is now on your home screen. Open it from there from now on.</p>
    </div>
  );
}

function AndroidSteps({ canPrompt, onInstall }: { canPrompt: boolean; onInstall: () => void }) {
  return (
    <div className="space-y-3" data-steps="android">
      {canPrompt && (
        <div className="space-y-2">
          <button type="button" className="btn-primary" onClick={onInstall} data-install-button>Install the app</button>
          <p className="text-sm text-muted">Or do it yourself:</p>
        </div>
      )}
      <ol className="list-decimal space-y-3 pl-5">
        <li>Open <strong>mudroom.4pottery.ca</strong> in <strong>Chrome</strong>.</li>
        <li>Tap the menu <strong>⋮</strong> at the top right.</li>
        <li>Tap <strong>Add to Home screen</strong> (on some phones it says <strong>Install app</strong>).</li>
        <li>Tap <strong>Install</strong>.</li>
      </ol>
      <p className="text-sm text-muted">
        Using Samsung Internet? Tap the menu <strong>☰</strong> at the bottom, then <strong>Add page to</strong>, then <strong>Home screen</strong>.
      </p>
    </div>
  );
}

/** How to install: iPhone and Android tabs, opening on this device's; a QR code on computers. */
export function InstallSteps({ qr }: { qr?: string }) {
  const { ready, installed, canPrompt, platform, install } = useInstall();
  const [done, setDone] = useState(false);
  const [picked, setPicked] = useState<"ios" | "android" | null>(null);
  if (!ready) return <div className="card h-40 animate-pulse" aria-hidden />;

  if (installed || done) {
    return (
      <div className="card space-y-2" data-install="installed">
        <p className="font-display text-xl font-bold">{installed ? "You're using the app 🎉" : "Installed 🎉"}</p>
        <p className="text-muted">{installed ? "This is the Mudroom app. Open it any time from your home screen." : "Find the Mudroom on your home screen or in your apps."}</p>
      </div>
    );
  }

  const tab = picked ?? (platform === "android" ? "android" : "ios");
  const tabs = [["ios", "iPhone / iPad"], ["android", "Android"]] as const;
  return (
    <div className="space-y-4" data-install={canPrompt ? "prompt" : platform}>
      {platform === "in-app-browser" && (
        <p role="alert" className="rounded-lg bg-gold/25 px-4 py-3 text-sm">
          This page opened inside another app (like Instagram or Facebook), which can&apos;t add it to your home screen.
          Use that app&apos;s menu to <strong>open it in Safari</strong> (iPhone) or <strong>Chrome</strong> (Android), then follow the steps below.
        </p>
      )}
      {platform === "desktop" && qr && (
        <div className="card flex flex-col items-center gap-4 sm:flex-row" data-install-qr>
          <div className="size-36 shrink-0 [&_svg]:size-full" aria-label="QR code for mudroom.4pottery.ca/app" role="img"
            dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="space-y-1 text-center sm:text-left">
            <p className="font-semibold">On a computer? Scan this with your phone&apos;s camera.</p>
            <p className="text-sm text-muted">It opens this page on your phone, ready to add to your home screen.</p>
          </div>
        </div>
      )}
      <div className="card space-y-4">
        <div role="tablist" aria-label="Your phone" className="flex gap-1 rounded-full bg-brand-soft p-1">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setPicked(k)}
              className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold transition ${tab === k ? "bg-surface text-brand-dark shadow-sm" : "text-muted hover:text-foreground"}`}>
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel">
          {tab === "ios" ? <IphoneSteps /> : <AndroidSteps canPrompt={canPrompt} onInstall={async () => setDone(await install())} />}
        </div>
      </div>
      {platform === "desktop" && (
        <p className="text-sm text-muted">Chrome and Edge on a computer can install it too: look for the install icon at the right of the address bar.</p>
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
