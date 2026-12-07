import Image from "next/image";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { Avatar } from "@/components/avatar";
import { isAdmin } from "@/lib/site";
import { pendingReviewCount } from "@/lib/catalog-server";
import { suggestionsWaiting } from "@/lib/collections";
import { unreadCount } from "@/lib/notifications";
import { openFeedbackCount, openReportCount } from "@/lib/moderation-server";
import { type MenuItem, PrimaryLinks, SiteMenu } from "@/components/site-menu";
import { signOut } from "@/app/auth/actions";
import { AppBack } from "@/components/app/install";
import logo from "../../public/brand/4pottery-logo.png";

export async function SiteHeader() {
  const profile = await getCurrentProfile();
  const admin = profile ? await isAdmin() : false;
  const [pending, reported, feedback] = admin ? await Promise.all([pendingReviewCount(), openReportCount(), openFeedbackCount()]) : [0, 0, 0];
  const [waiting, unread] = profile
    ? await Promise.all([suggestionsWaiting(profile.id), unreadCount(profile.id)])
    : [{ count: 0, collectionId: null }, 0];

  const collections = waiting.collectionId ? `/collections/${waiting.collectionId}#suggestions` : "/collections";
  const items: MenuItem[] = profile
    ? [
        { href: "/catalogue", label: "Catalogue", primary: true },
        { href: "/projects", label: "Projects", primary: true },
        { href: "/firing", label: "Firing", primary: true },
        { href: collections, label: "Collections", badge: waiting.count, divider: true },
        { href: "/following", label: "Following" },
        { href: "/saved", label: "Saved" },
        { href: `/u/${profile.username}?tab=wishlist`, label: "Wish list" },
        { href: `/u/${profile.username}`, label: "Your profile" },
        ...(admin ? [{ href: reported ? "/admin/reports" : feedback ? "/admin/feedback" : pending ? "/admin/review" : "/admin", label: "Admin", badge: pending + reported + feedback, gold: true }] : []),
        { href: "/tutorial", label: "Tutorial", divider: true },
        { href: "/app", label: "Get the app", webOnly: true },
        { href: "/feedback", label: "Feedback", withFrom: true },
        { href: "/settings", label: "Settings" },
      ]
    : [
        { href: "/catalogue", label: "Catalogue", primary: true },
        { href: "/tutorial", label: "Tutorial", primary: true },
        { href: "/collections", label: "Collections", divider: true },
        { href: "/app", label: "Get the app", webOnly: true },
        { href: "/feedback", label: "Feedback and contact", withFrom: true },
        { href: "/sign-in", label: "Sign in", divider: true },
        { href: "/sign-up", label: "Create an account" },
      ];

  return (
    <header className="sticky top-0 z-10 print:hidden bg-brand-dark text-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-1.5 whitespace-nowrap px-2 py-2.5 min-[380px]:gap-2 min-[380px]:px-3 sm:gap-3 sm:px-6">
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <AppBack />
          <a href="https://4pottery.ca" aria-label="4 Pottery website" className="shrink-0">
            <Image src={logo} alt="4 Pottery" priority className="h-7 w-auto shrink-0 min-[380px]:h-8 sm:h-10" />
          </a>
          <span className="hidden h-7 w-px bg-white/30 min-[380px]:block md:hidden lg:block" aria-hidden />
          <Link href="/" className="font-display text-base font-bold tracking-tight hover:text-gold min-[380px]:text-lg sm:text-xl md:hidden lg:inline">
            The Mudroom
          </Link>
        </div>

        <div className="flex min-w-0 items-center gap-1 text-sm sm:gap-2">
          <PrimaryLinks items={items} />
          {profile && (
            <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} data-tour="notifications"
              className="relative shrink-0 rounded-full p-1.5 text-white/85 hover:bg-white/10 hover:text-white">
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-gold px-1 text-center text-[11px] font-bold leading-4 text-brand-dark" aria-hidden>
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
          )}
          {profile ? (
            <Link href={`/u/${profile.username}`} aria-label="Your profile" className="ml-1 shrink-0">
              <Avatar url={profile.avatar_url} name={profile.display_name ?? profile.username} size={34} />
            </Link>
          ) : (
            <Link href="/sign-up" className="shrink-0 rounded-full bg-gold px-3 py-1.5 font-semibold text-brand-dark transition hover:bg-white">
              Get started
            </Link>
          )}
          <SiteMenu items={items} signOut={profile ? signOut : undefined} />
        </div>
      </div>
    </header>
  );
}
