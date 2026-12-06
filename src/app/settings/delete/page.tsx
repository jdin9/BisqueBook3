import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { DeleteAccountForm } from "./delete-form";

export const metadata: Metadata = { title: "Delete your account" };

export default async function DeleteAccountPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in?next=/settings/delete");
  const supabase = await createClient();
  const [{ count: projects }, { data: owned }] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", profile.id),
    supabase.from("collections").select("id, name, is_studio, members:collection_members(count)").eq("owner_id", profile.id),
  ]);
  const collections = (owned ?? []) as unknown as { id: string; name: string; is_studio: boolean; members: { count: number }[] }[];
  const studios = collections.filter((c) => c.is_studio && (c.members[0]?.count ?? 0) > 0);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/settings" className="text-sm text-muted hover:text-foreground">← Settings</Link>
      <div>
        <h1 className="font-display text-3xl font-bold">Delete your account</h1>
        <p className="mt-1 text-muted">
          This can&apos;t be undone. You have {projects ?? 0} {projects === 1 ? "project" : "projects"}
          {collections.length ? ` and ${collections.length} ${collections.length === 1 ? "collection" : "collections"}` : ""}. Just want to remove
          a few things? You can delete any project, recipe or collection from its own page instead.
        </p>
      </div>
      {studios.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900" data-studio-warning>
          You own {studios.map((s) => s.name).join(", ")}, with members. If you delete everything, the studio and its kiln records go too.
          If you keep your posts, it stays, but nobody can rename or delete it. Its managers can still run the kilns.
        </p>
      )}
      <div className="card">
        <DeleteAccountForm username={profile.username} />
      </div>
    </div>
  );
}
