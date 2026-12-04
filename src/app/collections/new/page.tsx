import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { CollectionForm } from "@/components/collections/collection-forms";

export const metadata: Metadata = { title: "Start a collection" };

export default async function NewCollectionPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in?next=/collections/new");
  if (!profile.onboarded) redirect("/welcome?next=/collections/new");

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link href="/collections" className="text-sm text-muted hover:text-foreground">← Collections</Link>
      <h1 className="font-display text-3xl font-bold">Start a collection</h1>
      <p className="text-muted">
        Name it, then add glazes and clay bodies from the catalog. You can invite others to help keep it
        up to date, and anyone can join it.
      </p>
      <div className="card">
        <CollectionForm />
      </div>
    </div>
  );
}
