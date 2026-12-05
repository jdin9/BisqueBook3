import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getBrands } from "@/lib/catalog-server";
import { quickPicks } from "@/lib/projects";
import { NewProjectForm } from "@/components/projects/project-forms";

export const metadata: Metadata = { title: "Start a project" };

export default async function NewProject() {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect("/sign-in?next=/projects/new");
  if (!viewer.onboarded) redirect("/welcome?next=/projects/new");
  const [brands, clayPicks] = await Promise.all([getBrands(), quickPicks(viewer.id, "clays")]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/projects" className="text-sm text-muted hover:text-foreground">← My projects</Link>
      <div>
        <h1 className="font-display text-3xl font-bold">Start a project</h1>
        <p className="mt-1 text-muted">Others can follow along as a work in progress until you mark it complete.</p>
      </div>
      <div className="card">
        <NewProjectForm userId={viewer.id} brands={brands} clayPicks={clayPicks} />
      </div>
    </div>
  );
}
