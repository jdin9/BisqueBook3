import Image from "next/image";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { Avatar } from "@/components/avatar";
import { isAdmin } from "@/lib/site";
import { pendingReviewCount } from "@/lib/catalog-server";
import { suggestionsWaiting } from "@/lib/collections";
import { type MenuItem, PrimaryLinks, SiteMenu } from "@/components/site-menu";
import { signOut } from "@/app/auth/actions";
import logo from "../../public/brand/4pottery-logo.png";

export async function SiteHeader() {
  const profile = await getCurrentProfile();
  const admin = profile ? await isAdmin() : false;
  const pending = admin ? await pendingReviewCount() : 0;
  const waiting = profile ? await suggestionsWaiting(profile.id) : { count: 0, collectionId: null };

  const collections = waiting.collectionId ? `/collections/${waiting.collectionId}#suggestions` : "/collections";
  const items: MenuItem[] = profile
    ? [
        { href: "/catalogue", label: "Catalogue", primary: true },
        { href: "/projects", label: "Projects", primary: true },
        { href: "/firing", label: "Firing", primary: true },
        { href: collections, label: "Collections", badge: waiting.count, divider: true },
        { href: "/following", label: "Following" },
        { href: "/saved", label: "Saved" },
        { href: `/u/${profile.username}`, label: "Your profile" },
        ...(admin ? [{ href: pending ? "/admin/review" : "/admin", label: "Admin", badge: pending, gold: true }] : []),
        { href: "/tutorial", label: "Tutorial", divider: true },
        { href: "/settings", label: "Settings" },
      ]
    : [
        { href: "/catalogue", label: "Catalogue", primary: true },
        { href: "/tutorial", label: "Tutorial", primary: true },
        { href: "/collections", label: "Collections", divider: true },
        { href: "/sign-in", label: "Sign in", divider: true },
        { href: "/sign-up", label: "Create an account" },
      ];

  return (
    <header className="sticky top-0 z-10 print:hidden bg-brand-dark text-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-1.5 whitespace-nowrap px-2 py-2.5 min-[380px]:gap-2 min-[380px]:px-3 sm:gap-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3" aria-label="The Mudroom home">
          <Image src={logo} alt="4 Pottery" priority className="h-7 w-auto shrink-0 min-[380px]:h-8 sm:h-10" />
          <span className="hidden h-7 w-px bg-white/30 min-[380px]:block md:hidden lg:block" aria-hidden />
          <span className="font-display text-base font-bold tracking-tight min-[380px]:text-lg sm:text-xl md:hidden lg:inline">
            The Mudroom
          </span>
        </Link>

        <div className="flex min-w-0 items-center gap-1 text-sm sm:gap-2">
          <PrimaryLinks items={items} />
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
