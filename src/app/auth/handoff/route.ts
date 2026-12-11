import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/validation";

/** 4 Pottery's other sites that sign in through The Mudroom. */
const APPS: Record<string, string> = {
  garage: (process.env.GARAGE_URL || "https://garage.4pottery.ca").replace(/\/$/, ""),
};

/**
 * One login across 4 Pottery's sites. Another site (The Garage) sends people
 * here with a random `state`. Signed in: make a one-time code and send them
 * back to that site's /auth/callback, whose server swaps it for who they are.
 * Signed out: sign in first, then come back here.
 */
export async function GET(request: NextRequest) {
  const { searchParams, pathname, search, origin } = request.nextUrl;
  const app = searchParams.get("app") ?? "";
  const state = searchParams.get("state") ?? "";
  const next = safeNextPath(searchParams.get("next"));
  const back = APPS[app];
  if (!back || state.length < 32 || state.length > 200) {
    return NextResponse.redirect(`${origin}/`);
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    return NextResponse.redirect(`${origin}/sign-in?next=${encodeURIComponent(pathname + search)}`);
  }

  const { data: code, error } = await supabase.rpc("create_login_handoff", { p_app: app, p_state: state });
  if (error || typeof code !== "string") {
    return NextResponse.redirect(`${back}/auth/failed?why=handoff`);
  }
  const res = NextResponse.redirect(`${back}/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
