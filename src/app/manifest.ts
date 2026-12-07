import type { MetadataRoute } from "next";

/** Makes the Mudroom installable as an app (home screen on phones, Chrome and Edge on computers). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "The Mudroom by 4 Pottery",
    short_name: "Mudroom",
    description: "Share your pottery, glaze layer by glaze layer.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f5f0",
    theme_color: "#1a3a2c",
    categories: ["lifestyle", "social", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon (Android, and Chrome/Edge on computers).
    shortcuts: [
      { name: "Your projects", short_name: "Projects", url: "/projects", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Start a project", short_name: "New project", url: "/projects/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Firing", short_name: "Firing", url: "/firing", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Catalogue", short_name: "Catalogue", url: "/catalogue", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
