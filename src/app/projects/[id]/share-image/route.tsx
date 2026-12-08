import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getCurrentProfile } from "@/lib/profile";
import { getProject, heroPhoto, refLabel } from "@/lib/projects";

// A picture to post on social media: the piece's main photo, its glazes and
// how many layers, the 4 Pottery / Mudroom mark and the potter's username.
// 1080 × 1350 (4:5), the tallest a post can be on Instagram and Facebook.

const W = 1080;
const H = 1350;
const GREEN = "#1a3a2c";
const GOLD = "#c5b675";

// The logo and the site's fonts (SIL Open Font License, see assets/share).
const asset = (name: string) => readFile(join(process.cwd(), "assets/share", name));
const logo = asset("4pottery-logo.png").then((b) => `data:image/png;base64,${b.toString("base64")}`);
const toArrayBuffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const fonts = Promise.all(
  ["merriweather-sans-latin-700-normal.woff", "assistant-latin-400-normal.woff", "assistant-latin-700-normal.woff"]
    .map((f) => asset(f).then(toArrayBuffer)),
);

/** The glazes in layer order; a glaze layered twice in a row reads "×2". */
function glazeText(names: string[]) {
  const groups: { name: string; n: number }[] = [];
  for (const name of names) {
    const last = groups.at(-1);
    if (last && last.name === name) last.n++;
    else groups.push({ name, n: 1 });
  }
  return groups.map((g) => g.name + (g.n > 1 ? ` ×${g.n}` : "")).join("  +  ");
}

export async function GET(_req: Request, { params }: RouteContext<"/projects/[id]/share-image">) {
  const { id } = await params;
  const [viewer, project] = await Promise.all([getCurrentProfile(), getProject(id)]);
  if (!viewer) return new Response("Sign in to make a share image", { status: 401 });
  if (!project) return new Response("Not found", { status: 404 });
  const hero = heroPhoto(project);
  if (!hero) return new Response("This piece has no photo yet", { status: 404 });

  const photoRes = await fetch(hero.url);
  if (!photoRes.ok) return new Response("Couldn't load the photo", { status: 502 });
  const type = photoRes.headers.get("content-type")?.startsWith("image/png") ? "image/png" : "image/jpeg";
  const photo = `data:${type};base64,${Buffer.from(await photoRes.arrayBuffer()).toString("base64")}`;

  const layers = project.steps.filter((s) => s.kind === "glaze" && s.glaze);
  const glazes = glazeText(layers.map((s) => refLabel(s.glaze!)));
  const size = glazes.length > 120 ? 30 : glazes.length > 70 ? 36 : 44;
  const layerLine = layers.length ? `${layers.length} ${layers.length === 1 ? "glaze layer" : "glaze layers"}` : project.title;

  const [display, regular, bold] = await fonts;
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: GREEN, color: "white", fontFamily: "Assistant" }}>
        {/* The photo fills whatever the text below leaves. */}
        <div style={{ flex: 1, display: "flex", backgroundImage: `url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 30, padding: "30px 48px 34px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 24 }}>
              <div style={{ fontSize: 26, color: GOLD, letterSpacing: 3, textTransform: "uppercase", fontWeight: 700 }}>{layerLine}</div>
              <div style={{ fontSize: 32, fontWeight: 700, color: GOLD }}>{`@${project.owner.username}`}</div>
            </div>
            <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.2, lineClamp: 2, display: "block" }}>
              {glazes || "Glazes not logged"}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not a page */}
              <img src={await logo} alt="" width={102} height={60} style={{ width: 102, height: 60 }} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "Merriweather Sans" }}>The Mudroom</div>
                <div style={{ fontSize: 22, color: "#cfdcd5" }}>Where potters share how their glazes fire · mudroom.4pottery.ca</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Merriweather Sans", data: display, weight: 700, style: "normal" },
        { name: "Assistant", data: regular, weight: 400, style: "normal" },
        { name: "Assistant", data: bold, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
