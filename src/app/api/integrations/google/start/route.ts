import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { GOOGLE_SCOPES } from "@/lib/sync/google";

export async function GET(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=/ajustes", request.url));
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/ajustes?google=sin-configurar", request.url));
  }
  const state = randomBytes(24).toString("base64url");
  const base = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${base}/api/integrations/google/callback`,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    // consent: sin él, Google no repite el refresh_token al reconectar.
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set("g_state", `${state}.${user.id}`, {
    httpOnly: true, secure: base.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/integrations/google",
  });
  return response;
}
