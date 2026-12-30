import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

const AUTH_PAGES = ["/login", "/registro", "/recuperar"];

/** Renueva la sesión y manda a /login a quien no la tenga. La seguridad real está en RLS. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;
  const isAuthPage = AUTH_PAGES.includes(pathname);

  const redirect = (to: string) => {
    const res = NextResponse.redirect(new URL(to, request.url));
    // Conserva las cookies renovadas.
    for (const cookie of response.cookies.getAll()) res.cookies.set(cookie);
    return res;
  };
  if (!signedIn && !isAuthPage) return redirect(`/login?next=${encodeURIComponent(pathname + search)}`);
  if (signedIn && isAuthPage) return redirect("/");
  return response;
}

export const config = {
  // Fuera: API (se autentica sola), callbacks de auth, página sin conexión y estáticos.
  matcher: ["/((?!api/|auth/|_next/|icons/|splash/|sin-conexion|sw.js|manifest.webmanifest|icon.svg|favicon.ico|.*\\.(?:png|js|map)$).*)"],
};
