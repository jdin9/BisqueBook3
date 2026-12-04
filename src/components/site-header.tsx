import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";

export async function SiteHeader() {
  const profile = await getCurrentProfile();

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="BisqueBook home">
          <Logo className="h-8 w-8" />
          <span className="font-display text-xl font-semibold tracking-tight">BisqueBook</span>
        </Link>

        <nav className="flex items-center gap-3 text-sm">
          {profile ? (
            <>
              <Link href="/settings" className="text-muted hover:text-foreground">
                Settings
              </Link>
              <Link href={`/u/${profile.username}`} aria-label="Your profile">
                <Avatar url={profile.avatar_url} name={profile.display_name ?? profile.username} size={34} />
              </Link>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="text-muted hover:text-foreground">
                Sign in
              </Link>
              <Link href="/sign-up" className="btn-primary px-3 py-1.5 text-sm">
                Sign up free
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
