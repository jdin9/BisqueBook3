import Image from "next/image";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { Avatar } from "@/components/avatar";
import { isAdmin } from "@/lib/site";
import { pendingReviewCount } from "@/lib/catalog-server";
import { suggestionsWaiting } from "@/lib/collections";
import logo from "../../public/brand/4pottery-logo.png";

export async function SiteHeader() {
  const profile = await getCurrentProfile();
  const admin = profile ? await isAdmin() : false;
  const pending = admin ? await pendingReviewCount() : 0;
  const waiting = profile ? await suggestionsWaiting(profile.id) : { count: 0, collectionId: null };

  return (
    <header className="sticky top-0 z-10 print:hidden bg-brand-dark text-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-1.5 whitespace-nowrap px-2 py-2.5 min-[380px]:gap-2 min-[380px]:px-3 sm:gap-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3" aria-label="The Mudroom home">
          <Image src={logo} alt="4 Pottery" priority className="h-7 w-auto shrink-0 min-[380px]:h-8 sm:h-10" />
          <span className={`hidden h-7 w-px bg-white/30 ${admin ? "md:block" : "sm:block"}`} aria-hidden />
          <span className={`hidden font-display text-xl font-bold tracking-tight ${admin ? "md:inline" : "sm:inline"}`}>
            The Mudroom
          </span>
        </Link>

        <nav className="flex min-w-0 items-center gap-1.5 text-[13px] min-[380px]:gap-2.5 min-[380px]:text-sm sm:gap-4">
          <Link href="/how-it-works" className="hidden text-white/80 hover:text-white md:inline">
            How it works
          </Link>
          <Link href="/catalogue" className="text-white/80 hover:text-white">
            Catalogue
          </Link>
          <Link href={waiting.collectionId ? `/collections/${waiting.collectionId}#suggestions` : "/collections"}
            className="text-white/80 hover:text-white"
            aria-label={waiting.count ? `Collections, ${waiting.count} suggestions waiting` : undefined}>
            Collections
            {waiting.count > 0 && <span className="ml-1 rounded-full bg-gold px-1.5 py-px text-xs font-semibold text-brand-dark">{waiting.count}</span>}
          </Link>
          {profile ? (
            <>
              <Link href="/projects" className="text-white/80 hover:text-white">
                Projects
              </Link>
              <Link href="/following" className="hidden text-white/80 hover:text-white md:inline">
                Following
              </Link>
              <Link href="/saved" className="hidden text-white/80 hover:text-white sm:inline">
                Saved
              </Link>
              {admin && (
                <Link href={pending ? "/admin/review" : "/admin"} className="font-semibold text-gold hover:text-white"
                  aria-label={pending ? `Admin, ${pending} to review` : "Admin"}>
                  <span className="hidden min-[400px]:inline">Admin</span>
                  <span className="min-[400px]:hidden" aria-hidden>⚙</span>
                  {pending > 0 && <span className="ml-1 rounded-full bg-gold px-1.5 py-px text-xs text-brand-dark">{pending}</span>}
                </Link>
              )}
              <Link href="/settings" className="hidden text-white/80 hover:text-white sm:inline">
                Settings
              </Link>
              <Link href={`/u/${profile.username}`} aria-label="Your profile">
                <Avatar url={profile.avatar_url} name={profile.display_name ?? profile.username} size={34} />
              </Link>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="hidden text-white/80 hover:text-white sm:inline">
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="rounded-full bg-gold px-3 py-1.5 font-semibold text-brand-dark transition hover:bg-white"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
