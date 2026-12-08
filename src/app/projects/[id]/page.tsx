import type { Metadata } from "next";
import { ShareImage } from "@/components/projects/share-image";
import { siteOrigin } from "@/lib/origin";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { UnverifiedTag } from "@/components/projects/catalog-picker";
import { catalogHref } from "@/lib/catalog";
import { SubmitButton } from "@/components/form-bits";
import { Timeline, formatDate } from "@/components/projects/timeline";
import { getCurrentProfile } from "@/lib/profile";
import { firingResults, getProject, glazeList, heroPhoto, refLabel, shareCaption } from "@/lib/projects";
import { completeProject, reopenProject, setReadyToFire } from "@/app/projects/actions";
import { removeFromKilnLoad } from "@/app/studios/actions";
import { setSocialPick } from "@/app/admin/actions";
import { ReportButton } from "@/components/moderation/report-button";
import { loadsForProject, myStudios, problemsForProject } from "@/lib/studios";
import { problemList } from "@/lib/kiln-problems";
import { isAdmin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const p = await getProject((await params).id);
  if (!p) return { title: "Project not found" };
  const hero = heroPhoto(p);
  return {
    title: p.title,
    openGraph: hero ? { images: [hero.url] } : undefined,
  };
}

export default async function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const [project, viewer, sp] = await Promise.all([getProject(id), getCurrentProfile(), searchParams]);
  if (!project) notFound();
  const isOwner = viewer?.id === project.owner.id;
  const complete = project.status === "complete";
  const hero = heroPhoto(project);
  const glazes = [...new Map(project.steps.flatMap((s) => (s.glaze ? [[s.glaze.id, s.glaze] as const] : []))).values()];
  const results = firingResults(project);
  const unfired = project.steps.filter((s) => s.kind === "glaze" && s.glaze && !results.some((r) => r.layers.includes(s)));
  const owner = project.owner;
  const shareText = shareCaption({
    id: project.id, title: project.title, username: owner.username,
    glazes: project.steps.flatMap((s) => (s.kind === "glaze" && s.glaze ? [s.glaze] : [])),
  }, await siteOrigin());
  const [inKiln, kilnProblems, studios] = isOwner
    ? await Promise.all([loadsForProject(project.id), problemsForProject(project.id), myStudios(project.owner.id)])
    : [[], [], []];
  // Admins sharing this piece on 4 Pottery's socials: whether its photos may be used.
  const sharing = viewer && !isOwner && (await isAdmin())
    ? await (async () => {
      const supabase = await createClient();
      const [{ data: prof }, { data: pick }] = await Promise.all([
        supabase.from("profiles").select("photos_for_ads").eq("id", owner.id).maybeSingle(),
        supabase.from("social_picks").select("status").eq("project_id", project.id).maybeSingle(),
      ]);
      return { photosOk: !!prof?.photos_for_ads, pick: (pick?.status ?? null) as "shared" | "rejected" | null };
    })()
    : null;
  const offerReady = isOwner && studios.length > 0 && project.status === "in_progress" && inKiln.length === 0;
  // Marks from before studios were picked have none: they're for every studio.
  const readyFor = studios.find((s) => s.id === project.ready_to_fire_studio) ?? null;
  const studioFired = isOwner
    ? project.steps.filter((s) => s.kind === "firing" && s.firing?.kiln_load_id && s.photos.length === 0)
    : [];

  return (
    <div className="space-y-8">
      {isOwner && <Link href="/projects" className="text-sm text-muted hover:text-foreground">← My projects</Link>}

      {sp.new && (
        <p role="status" className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          Project started. Add glaze layers and firings as they happen. Others can follow along: it shows as a work in progress until you mark it complete.
        </p>
      )}
      {inKiln.map((l) => (
        <div key={l.id} role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gold/20 px-4 py-2.5 text-sm">
          <span>🔥 In the kiln at <strong>{l.studio}</strong>: {l.name}. When it&apos;s fired, the firing goes on your timeline.</span>
          <form action={removeFromKilnLoad}>
            <input type="hidden" name="load_id" value={l.id} />
            <input type="hidden" name="project_id" value={project.id} />
            <input type="hidden" name="next" value={`/projects/${project.id}`} />
            <SubmitButton className="font-semibold text-brand-dark underline" pendingText="…">Take it out</SubmitButton>
          </form>
        </div>
      ))}
      {kilnProblems.map((k, i) => (
        <div key={i} role="status" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800" data-kiln-problem>
          <strong>{k.studio}</strong> noted a problem from the {k.load} firing{k.fired_on ? ` (${formatDate(k.fired_on)})` : ""}:{" "}
          {problemList(k.problems).join(", ").toLowerCase() || "see note"}.
          {k.note && <span className="block">&ldquo;{k.note}&rdquo;</span>}
          {k.photos.length > 0 && (
            <span className="mt-1.5 flex flex-wrap gap-1.5" data-kiln-problem-photos>
              {k.photos.map((ph) => (
                <a key={ph.id} href={ph.url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
                  <img src={ph.url} alt="Photo of the problem" loading="lazy" className="size-16 rounded-lg object-cover" />
                </a>
              ))}
            </span>
          )}
        </div>
      ))}
      {studioFired.map((s) => (
        <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          <span>Your studio fired this on {formatDate(s.happened_on)}. Add photos and how it came out.</span>
          <Link href={`/projects/${project.id}/steps/${s.id}`} className="btn-primary px-3 py-1.5 text-sm">Add results</Link>
        </div>
      ))}
      {sp.complete_error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">
          Couldn&apos;t mark it complete. Please try again.
        </p>
      )}
      {sp.ready === "1" && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          🔥 Marked ready to fire{readyFor ? ` at ${readyFor.name}` : ""}. {readyFor ? "They see" : "Your studio sees"} it at the top of the list when they load the kiln.
        </p>
      )}
      {sp.ready === "pick" && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">Choose which studio is firing it.</p>
      )}
      {sp.completed && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          🎉 Marked complete. It no longer shows as a work in progress.
        </p>
      )}

      {isOwner && project.hidden_at && (
        <p role="status" className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900" data-hidden-notice>
          This project was reported, so it&apos;s hidden from everyone but you while an admin reviews it.{" "}
          <Link href="/guidelines" className="underline">Community guidelines</Link>
        </p>
      )}
      {isOwner && project.mature && project.mature_source === "reports" && (
        <p role="status" className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          People reported this project as not suitable for kids, so it&apos;s tagged 18+: members under 18 and visitors don&apos;t see it.
          An admin will check the tag.
        </p>
      )}

      <section className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        {hero ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage URLs
          <img src={hero.url} alt={project.title} className="aspect-square w-full rounded-2xl object-cover" />
        ) : (
          <div className="flex aspect-[3/1] w-full flex-col items-center justify-center gap-1 rounded-2xl bg-brand-soft text-center text-sm text-muted md:aspect-square">
            <span className="text-4xl text-brand/30" aria-hidden>◍</span>
            No photos yet
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            {(!complete || project.mature) && (
              <div className="flex flex-wrap gap-1.5">
                {!complete && (
                  <span className="inline-block rounded-full bg-gold/30 px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                    Work in progress
                  </span>
                )}
                {project.mature && (
                  <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800" title="Not shown to members under 18" data-mature-badge>
                    18+
                  </span>
                )}
              </div>
            )}
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{project.title}</h1>
            <Link href={`/u/${owner.username}`} className="inline-flex items-center gap-2 text-sm hover:underline">
              <Avatar url={owner.avatar_url} name={owner.display_name ?? owner.username} size={24} />
              {owner.display_name ?? `@${owner.username}`}
            </Link>
            {complete && project.completed_at && (
              <p className="text-xs text-muted">Completed {formatDate(project.completed_at.slice(0, 10))}</p>
            )}
            {viewer && hero && (
              <div className="pt-1">
                <ShareImage projectId={project.id} fileName={`mudroom-${project.id.slice(0, 8)}.png`} caption={shareText} />
              </div>
            )}
          </div>

          {!viewer ? (
            <div className="space-y-3 rounded-2xl bg-brand-soft p-5">
              <p className="font-display text-lg font-bold">See how it was made</p>
              <p className="text-sm text-muted">
                Join the Mudroom to see the clay, every glaze layer and how it was applied, and the firings
                behind this piece. It&apos;s free.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/sign-up" className="btn-primary text-sm">Join to see the details</Link>
                <Link href={`/sign-in?next=/projects/${project.id}`} className="btn-secondary text-sm">Sign in</Link>
              </div>
            </div>
          ) : (
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-semibold">Clay body</dt>
              <dd className="text-muted">
                {project.clay ? (
                  <>
                    <Link href={catalogHref("clays", project.clay)} className="hover:underline">{refLabel(project.clay)}</Link>
                    {project.clay.status === "pending" && <UnverifiedTag />}
                  </>
                ) : "Not recorded"}
              </dd>
            </div>
            {results.length === 0 ? (
              <div>
                <dt className="font-semibold">Glazes</dt>
                <dd className="text-muted">
                  {glazes.length ? (
                    <ul className="space-y-0.5">{glazes.map((g) => <li key={g.id}>{refLabel(g)}</li>)}</ul>
                  ) : (
                    "None yet"
                  )}
                </dd>
              </div>
            ) : (
              <div>
                <dt className="font-semibold">{results.length === 1 ? "Glaze firing" : "Glaze firings"}</dt>
                <dd>
                  <ol className="space-y-2">
                    {results.map((r) => (
                      <li key={r.step.id}>
                        <a href={`#step-${r.step.id}`} className="text-xs font-semibold uppercase tracking-wide text-muted hover:text-foreground">
                          {r.number === 1 ? "First firing" : r.number === 2 ? "Reglaze" : `Reglaze ${r.number - 1}`}
                        </a>
                        <p className="text-muted">
                          {r.layers.length ? glazeList(r.layers.map((l) => l.glaze!)) : "No glaze layers logged"}
                        </p>
                      </li>
                    ))}
                  </ol>
                  {unfired.length > 0 && (
                    <p className="mt-2 text-muted">
                      <span className="text-xs font-semibold uppercase tracking-wide">Not fired yet: </span>
                      {glazeList(unfired.map((l) => l.glaze!))}
                    </p>
                  )}
                </dd>
              </div>
            )}
          </dl>
          )}

          {isOwner && (
            <div className="space-y-3 border-t border-line pt-4">
              {offerReady && (
                <form action={setReadyToFire} id="ready-to-fire" className="flex scroll-mt-24 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-gold/15 px-3 py-2.5 text-sm" data-ready-to-fire>
                  <input type="hidden" name="project_id" value={project.id} />
                  {project.ready_to_fire_at ? (
                    <>
                      <span className="font-semibold">🔥 Ready to fire{readyFor && studios.length > 1 ? ` at ${readyFor.name}` : ""}</span>
                      <span className="text-muted">since {formatDate(new Date(project.ready_to_fire_at).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }))}. {readyFor && studios.length > 1 ? "They see" : "Your studio sees"} it first when loading the kiln.</span>
                      <SubmitButton className="text-muted underline hover:text-foreground" pendingText="…">Not ready after all</SubmitButton>
                    </>
                  ) : (
                    <>
                      <input type="hidden" name="ready" value="1" />
                      {studios.length > 1 ? (
                        <label className="flex items-center gap-2">
                          <span className="font-semibold">Studio</span>
                          <select name="studio_id" required defaultValue="" className="field-input w-auto max-w-[14rem] py-1.5 text-sm">
                            <option value="" disabled>Choose a studio…</option>
                            {studios.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                          </select>
                        </label>
                      ) : (
                        <input type="hidden" name="studio_id" value={studios[0].id} />
                      )}
                      <SubmitButton className="btn-primary px-3 py-1.5 text-sm" pendingText="…">🔥 Ready to fire</SubmitButton>
                      <span className="text-muted">
                        Puts it at the top of {studios.length > 1 ? "that studio" : "your studio"}&apos;s list when they load the kiln.
                      </span>
                    </>
                  )}
                </form>
              )}
              <div className="flex flex-wrap gap-2">
                <Link href={`/projects/${project.id}/add/glaze`} className="btn-primary text-sm">+ Glaze layer</Link>
                <Link href={`/projects/${project.id}/add/firing`} className="btn-primary text-sm">+ Firing</Link>
                <Link href={`/projects/${project.id}/add/note`} className="btn-secondary text-sm">+ Note</Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {!complete ? (
                  hero ? (
                    <form action={completeProject}>
                      <input type="hidden" name="project_id" value={project.id} />
                      <SubmitButton className="font-semibold text-brand hover:underline" pendingText="Marking complete…">✓ Mark complete</SubmitButton>
                    </form>
                  ) : (
                    <span className="text-muted">Add a photo to mark it complete</span>
                  )
                ) : (
                  <>
                    <form action={reopenProject}>
                      <input type="hidden" name="project_id" value={project.id} />
                      <SubmitButton className="text-muted hover:text-foreground" pendingText="…">Back to in progress</SubmitButton>
                    </form>
                  </>
                )}
                <Link href={`/projects/${project.id}/edit`} className="text-muted hover:text-foreground">Edit title or clay</Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {viewer && (
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold">The log</h2>
          <Timeline steps={project.steps} projectId={project.id} canEdit={isOwner} mainPhotoId={hero?.id} />
        </section>
      )}

      {sharing && (
        <section className="card space-y-2 border-gold bg-gold/10 text-sm" data-sharing>
          <h2 className="font-semibold">Sharing this piece? <span className="text-xs font-normal text-muted">(only admins see this)</span></h2>
          <p>Tag their Mudroom username: <strong>@{owner.username}</strong></p>
          <p data-photos-for-ads={sharing.photosOk ? "yes" : "no"}>
            {sharing.photosOk
              ? "✓ They allow their photos in 4 Pottery's posts and ads."
              : "✗ They haven't allowed their photos in 4 Pottery's posts and ads. Ask them first."}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1" data-social-pick={sharing.pick ?? "none"}>
            {sharing.pick && <span className="font-semibold">{sharing.pick === "shared" ? "✓ Marked shared" : "Rejected for socials"}</span>}
            {sharing.pick !== "shared" && (
              <form action={setSocialPick}>
                <input type="hidden" name="project_id" value={project.id} />
                <input type="hidden" name="status" value="shared" />
                <input type="hidden" name="back" value="project" />
                <SubmitButton className="btn-secondary text-sm" pendingText="…">Mark shared</SubmitButton>
              </form>
            )}
            {sharing.pick && (
              <form action={setSocialPick}>
                <input type="hidden" name="project_id" value={project.id} />
                <input type="hidden" name="status" value="undo" />
                <input type="hidden" name="back" value="project" />
                <SubmitButton className="text-sm text-muted hover:text-foreground" pendingText="…">Undo</SubmitButton>
              </form>
            )}
            <Link href="/admin/socials" className="text-sm text-brand hover:underline">Admin → Socials</Link>
          </div>
        </section>
      )}

      {!isOwner && (
        <ReportButton kind="project" id={project.id} back={`/projects/${project.id}`} signedIn={!!viewer} error={sp.report} />
      )}

      <p className="border-t border-line pt-4 text-xs text-muted">
        The Mudroom never certifies a glaze combination as food safe. Check the manufacturer&apos;s guidance and test your own work.
      </p>
    </div>
  );
}
