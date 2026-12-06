import { redirect } from "next/navigation";

/** Marking complete is now a button on the project page; old links land there. */
export default async function CompleteProject({ params }: PageProps<"/projects/[id]/complete">) {
  redirect(`/projects/${(await params).id}`);
}
