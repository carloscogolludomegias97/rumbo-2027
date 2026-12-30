import { createClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error("Estas pruebas sólo se ejecutan contra un Supabase local");

export const admin = getAdminClient();

export async function newUser(name: string) {
  const email = `test-${crypto.randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "prueba-1234", email_confirm: true, user_metadata: { display_name: name } });
  if (error) throw error;
  const db = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", { auth: { persistSession: false } });
  const signed = await db.auth.signInWithPassword({ email, password: "prueba-1234" });
  if (signed.error) throw signed.error;
  return { id: data.user.id, db };
}
export type TestUser = Awaited<ReturnType<typeof newUser>>;

export async function householdOf(user: TestUser) {
  const { data } = await user.db.from("households").select("id").single();
  return data?.id ?? "";
}

export async function link(a: TestUser, b: TestUser) {
  const invite = await a.db.rpc("create_invite");
  if (invite.error) throw invite.error;
  const result = await b.db.rpc("accept_invite", { invite_code: invite.data.code });
  if (result.error) throw result.error;
}

export async function cleanup(...users: TestUser[]) {
  const homes = await Promise.all(users.map(householdOf));
  for (const u of users) await admin.auth.admin.deleteUser(u.id);
  await admin.from("households").delete().in("id", homes.filter(Boolean));
}
