import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

export default async function Goodbye({ searchParams }: PageProps<"/goodbye">) {
  const kept = (await searchParams).kept === "1";
  return (
    <div className="mx-auto max-w-lg">
      <div className="card space-y-3 text-center" data-goodbye>
        <h1 className="font-display text-2xl font-bold">Your account is deleted</h1>
        <p className="text-muted">
          {kept
            ? "Your posts are still up as \"Former member\". Your email, birthday, name and profile photo are gone."
            : "Everything you posted has been deleted."}{" "}
          Thanks for being part of the Mudroom.
        </p>
        <Link href="/" className="btn-secondary">Back to the Mudroom</Link>
      </div>
    </div>
  );
}
