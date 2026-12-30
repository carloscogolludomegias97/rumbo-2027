"use server";

import { z } from "zod";
import { getAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";
import { AppleProvider } from "@/lib/sync/caldav";
import { decryptSecret, encryptSecret } from "@/lib/sync/crypto";
import { loadProvider, syncAccount, type SyncSummary } from "@/lib/sync/engine";
import { revokeGoogleToken, type GoogleCredentials } from "@/lib/sync/google";
import { ReauthError } from "@/lib/sync/types";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: unknown): { ok: false; error: string } => {
  if (error instanceof ReauthError) return { ok: false, error: error.message };
  console.error("[integraciones]", error);
  return { ok: false, error: "No se ha podido completar. Inténtalo de nuevo en unos minutos." };
};

/** La cuenta, sólo si es de quien llama. */
async function ownAccount(admin: AdminClient, accountId: string) {
  const user = await getUser();
  if (!user || !z.uuid().safeParse(accountId).success) return null;
  const { data } = await admin.from("calendar_accounts").select("*").eq("id", accountId).eq("user_id", user.id).maybeSingle();
  return data;
}

export async function connectApple(input: { username: string; password: string }): Promise<Result<{ accountId: string }>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Vuelve a iniciar sesión." };
  const parsed = z
    .object({ username: z.email("Escribe el correo de tu Apple ID"), password: z.string().trim().min(8, "Falta la contraseña de aplicación").max(100) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const calendars = await new AppleProvider(parsed.data, "").listCalendars();
    if (calendars.length === 0) return { ok: false, error: "Esa cuenta no tiene ningún calendario en iCloud." };
    const admin = getAdminClient();
    const { data: existing } = await admin
      .from("calendar_accounts").select("id").eq("user_id", user.id).eq("provider", "apple").eq("label", parsed.data.username).maybeSingle();
    let accountId = existing?.id;
    if (!accountId) {
      const { data, error } = await admin
        .from("calendar_accounts")
        .insert({ user_id: user.id, provider: "apple", label: parsed.data.username, calendar_id: calendars[0].id, calendar_name: calendars[0].name })
        .select("id").single();
      if (error) throw new Error(error.message);
      accountId = data.id;
    }
    await storeCredentials(admin, accountId, parsed.data);
    return { ok: true, accountId };
  } catch (error) {
    return fail(error);
  }
}

async function storeCredentials(admin: AdminClient, accountId: string, secret: unknown) {
  const { error } = await admin.from("calendar_credentials").upsert({
    account_id: accountId, ciphertext: encryptSecret(secret, accountId), updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  await admin.from("calendar_accounts").update({ status: "ok", last_error: null }).eq("id", accountId);
}

export async function listCalendars(accountId: string): Promise<Result<{ calendars: { id: string; name: string }[] }>> {
  try {
    const admin = getAdminClient();
    const account = await ownAccount(admin, accountId);
    if (!account) return { ok: false, error: "Esa cuenta ya no está conectada." };
    return { ok: true, calendars: await (await loadProvider(admin, account)).listCalendars() };
  } catch (error) {
    return fail(error);
  }
}

/** Deja de seguir un calendario sin tocar nada fuera: primero los enlaces, luego lo importado. */
async function forgetImported(admin: AdminClient, accountId: string, userId: string) {
  await admin.from("event_links").delete().eq("account_id", accountId);
  await admin.from("events").delete().eq("origin_account_id", accountId).eq("created_by", userId);
  await admin.from("event_deletions").delete().eq("account_id", accountId);
}

export async function changeCalendar(accountId: string, calendarId: string): Promise<Result> {
  try {
    const admin = getAdminClient();
    const account = await ownAccount(admin, accountId);
    if (!account) return { ok: false, error: "Esa cuenta ya no está conectada." };
    if (account.calendar_id === calendarId) return { ok: true };
    const chosen = (await (await loadProvider(admin, account)).listCalendars()).find((c) => c.id === calendarId);
    if (!chosen) return { ok: false, error: "Ese calendario ya no existe." };
    await forgetImported(admin, account.id, account.user_id);
    await admin.from("calendar_accounts")
      .update({ calendar_id: chosen.id, calendar_name: chosen.name, sync_token: null, last_synced_at: null }).eq("id", account.id);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function disconnectAccount(accountId: string, removeImported: boolean): Promise<Result> {
  try {
    const admin = getAdminClient();
    const account = await ownAccount(admin, accountId);
    if (!account) return { ok: true };
    if (removeImported) await forgetImported(admin, account.id, account.user_id);
    if (account.provider === "google") {
      const { data } = await admin.from("calendar_credentials").select("ciphertext").eq("account_id", account.id).maybeSingle();
      if (data) await revokeGoogleToken((decryptSecret(data.ciphertext, account.id) as GoogleCredentials).refreshToken);
    }
    await admin.from("calendar_accounts").delete().eq("id", account.id);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function syncNow(accountId: string): Promise<Result<{ summary: SyncSummary }>> {
  try {
    const admin = getAdminClient();
    const account = await ownAccount(admin, accountId);
    if (!account) return { ok: false, error: "Esa cuenta ya no está conectada." };
    return { ok: true, summary: await syncAccount(admin, account.id) };
  } catch (error) {
    return fail(error);
  }
}
