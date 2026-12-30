import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/sync/crypto";
import { exchangeGoogleCode } from "@/lib/sync/google";

function emailFrom(idToken: string | undefined) {
  // Llega directo de Google por TLS: no hace falta verificar la firma para leer el correo.
  try {
    const claims = JSON.parse(Buffer.from((idToken ?? "").split(".")[1], "base64url").toString()) as { email?: string };
    return claims.email ?? "Google";
  } catch {
    return "Google";
  }
}

export async function GET(request: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const done = (result: string) => {
    const response = NextResponse.redirect(`${base}/ajustes?google=${result}`);
    response.cookies.set("g_state", "", { maxAge: 0, path: "/api/integrations/google" });
    return response;
  };
  const user = await getUser();
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!user || !state || request.cookies.get("g_state")?.value !== `${state}.${user.id}`) return done("error");
  if (!code) return done("cancelado");
  try {
    const tokens = await exchangeGoogleCode(code, `${base}/api/integrations/google/callback`);
    if (!tokens.refresh_token || !tokens.scope.includes("calendar.events")) return done("permisos");
    const label = emailFrom(tokens.id_token);
    const admin = getAdminClient();
    const { data: existing } = await admin
      .from("calendar_accounts").select("id").eq("user_id", user.id).eq("provider", "google").eq("label", label).maybeSingle();
    let id = existing?.id;
    if (!id) {
      const { data, error } = await admin
        .from("calendar_accounts")
        .insert({ user_id: user.id, provider: "google", label, calendar_id: "primary", calendar_name: "Principal" })
        .select("id").single();
      if (error) throw new Error(error.message);
      id = data.id;
    }
    const { error } = await admin.from("calendar_credentials").upsert({
      account_id: id, ciphertext: encryptSecret({ refreshToken: tokens.refresh_token }, id), updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    await admin.from("calendar_accounts").update({ status: "ok", last_error: null }).eq("id", id);
    return done("conectado");
  } catch (error) {
    console.error("[google]", error);
    return done("error");
  }
}
