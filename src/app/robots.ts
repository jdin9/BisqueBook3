import type { MetadataRoute } from "next";
import { siteIsPrivate } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (await siteIsPrivate()) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/settings", "/welcome"] } };
}
