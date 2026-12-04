import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Mudroom by 4 Pottery",
    short_name: "Mudroom",
    description: "Share your pottery, glaze layer by glaze layer.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f5f0",
    theme_color: "#1a3a2c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
