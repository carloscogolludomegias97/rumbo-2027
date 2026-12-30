import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

/** Cliente con la sesión de la persona: siempre sujeto a RLS. */
export async function getServerClient() {
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // En Server Components no se pueden escribir cookies; lo hace proxy.ts.
        }
      },
    },
  });
}

/** Usuario verificado contra Supabase Auth, o null. */
export async function getUser() {
  const supabase = await getServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}
