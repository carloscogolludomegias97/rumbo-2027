import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/features/auth/safe-next";
import { getServerClient } from "@/lib/supabase/server";

/** Destino de los enlaces de correo: confirmar cuenta y recuperar contraseña. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const supabase = await getServerClient();
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  return NextResponse.redirect(new URL(ok ? safeNext(params.get("next")) : "/login?aviso=enlace", request.url));
}
