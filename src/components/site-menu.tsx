"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type MenuItem = {
  href: string;
  label: string;
  /** A count shown as a badge (suggestions waiting, things to review). */
  badge?: number;
  /** Also shown in the bar on wider screens, so the menu lists it on phones only. */
  primary?: boolean;
  /** Starts a new group in the menu. */
  divider?: boolean;
  gold?: boolean;
  /** Pass along the page it was opened from (?from=), e.g. for feedback. */
  withFrom?: boolean;
  /** Not shown inside the installed app (e.g. "Get the app"). */
  webOnly?: boolean;
};

// A studio's kiln pages live under its collection but belong to Firing.
const KILN_PAGES = /^\/collections\/[^/]+\/kilns?(\/|$)/;

function isActive(pathname: string, href: string) {
  const path = href.split(/[?#]/)[0];
  if (KILN_PAGES.test(pathname)) return path === "/firing";
  return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
}

/** The main links in the bar (wider screens). */
export function PrimaryLinks({ items }: { items: MenuItem[] }) {
  const pathname = usePathname();
  return (
    <>
      {items.filter((i) => i.primary).map((i) => (
        <Link key={i.href} href={i.href} aria-current={isActive(pathname, i.href) ? "page" : undefined}
          className="hidden rounded-full px-3 py-1.5 text-white/80 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:text-white md:inline-block">
          {i.label}
          {!!i.badge && <span className="ml-1 rounded-full bg-gold px-1.5 py-px text-xs font-semibold text-brand-dark">{i.badge}</span>}
        </Link>
      ))}
    </>
  );
}

/** The menu: everything on phones; the rest (beyond the bar's links) on wider screens. */
export function SiteMenu({ items, signOut }: { items: MenuItem[]; signOut?: (fd: FormData) => void }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Close on navigation (links close it themselves), outside click and Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const firstSecondary = items.findIndex((i) => !i.primary);
  const badges = items.reduce((n, i) => n + (i.badge ?? 0), 0);
  const hiddenBadges = items.filter((i) => !i.primary).reduce((n, i) => n + (i.badge ?? 0), 0);

  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="site-menu" data-tour="menu"
        aria-label={badges ? `Menu, ${badges} waiting` : "Menu"}
        className="relative flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1.5 text-sm font-semibold hover:bg-white/10">
        <svg viewBox="0 0 20 20" className="size-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
        </svg>
        <span className="hidden min-[420px]:inline">Menu</span>
        {/* What's waiting inside: everything on phones; on wider screens, only what the bar doesn't show. */}
        {badges > 0 && <span className="rounded-full bg-gold px-1.5 py-px text-xs text-brand-dark md:hidden" aria-hidden>{badges}</span>}
        {hiddenBadges > 0 && <span className="hidden rounded-full bg-gold px-1.5 py-px text-xs text-brand-dark md:inline" aria-hidden>{hiddenBadges}</span>}
      </button>
      {open && (
        <nav id="site-menu" aria-label="Menu"
          className="absolute right-0 top-full mt-2 w-60 max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-line bg-surface py-1.5 text-foreground shadow-xl">
          <ul>
            {items.map((i, n) => (
              <li key={i.href} className={`${i.primary ? "md:hidden" : ""} ${i.webOnly ? "standalone:hidden" : ""} ${i.divider ? "mt-1.5 border-t border-line pt-1.5" : ""} ${
                n === firstSecondary ? "md:mt-0 md:border-t-0 md:pt-0" : ""}`}>
                <Link href={i.withFrom && pathname !== i.href ? `${i.href}?from=${encodeURIComponent(pathname)}` : i.href} onClick={() => setOpen(false)} aria-current={isActive(pathname, i.href) ? "page" : undefined}
                  className={`flex items-center justify-between px-4 py-2.5 text-[15px] hover:bg-brand-soft aria-[current=page]:font-semibold aria-[current=page]:text-brand ${i.gold ? "font-semibold text-brand-dark" : ""}`}>
                  {i.label}
                  {!!i.badge && <span className="rounded-full bg-gold px-1.5 py-px text-xs font-semibold text-brand-dark">{i.badge}</span>}
                </Link>
              </li>
            ))}
            {signOut && (
              <li className="mt-1.5 border-t border-line pt-1.5">
                <form action={signOut}>
                  <button type="submit" className="w-full px-4 py-2.5 text-left text-[15px] text-muted hover:bg-brand-soft hover:text-foreground">Sign out</button>
                </form>
              </li>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
