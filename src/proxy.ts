import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/** The one public address of the live site. */
const CANONICAL_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || "https://mudroom.4pottery.ca").replace(/\/$/, "");

export async function proxy(request: NextRequest) {
  // On the live site, send visitors of the *.vercel.app address to the real
  // domain so sign-in cookies and links always use one address. Preview
  // deployments (VERCEL_ENV=preview) keep their own addresses.
  const host = request.headers.get("host") ?? "";
  if (
    process.env.VERCEL_ENV === "production" &&
    host.endsWith(".vercel.app") &&
    !CANONICAL_ORIGIN.endsWith(".vercel.app") // never redirect in a loop
  ) {
    const { pathname, search } = request.nextUrl;
    return NextResponse.redirect(`${CANONICAL_ORIGIN}${pathname}${search}`, 308);
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, images and the app manifest/icons.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
