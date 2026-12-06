"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setFollowing } from "@/app/following/actions";

/** Follow / Following. Visitors are sent to sign up; your own profile shows nothing. */
export function FollowButton({
  userId,
  name,
  following: initial,
  signedIn,
  small = false,
}: {
  userId: string;
  name: string;
  following: boolean;
  signedIn: boolean;
  small?: boolean;
}) {
  const router = useRouter();
  const [following, setFollowingState] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const size = small ? "px-3 py-1 text-xs" : "px-5 py-2 text-sm";

  if (!signedIn) {
    return <Link href="/sign-up" className={`btn-primary ${size}`} aria-label={`Follow ${name} (join to follow)`}>Follow</Link>;
  }

  function toggle() {
    const next = !following;
    setFollowingState(next);
    setError(undefined);
    start(async () => {
      const r = await setFollowing(userId, next);
      setFollowingState(r.following);
      setError(r.error);
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button type="button" onClick={toggle} disabled={pending} aria-pressed={following}
        aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
        className={`group ${following ? "btn-secondary" : "btn-primary"} ${size}`}>
        {following ? (
          <>
            <span className="group-hover:hidden">✓ Following</span>
            <span className="hidden group-hover:inline">Unfollow</span>
          </>
        ) : "Follow"}
      </button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
