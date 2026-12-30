import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { VAPID_PUBLIC_KEY } from "@/lib/env";
import type { AdminClient } from "@/lib/supabase/admin";

export interface PushPayload {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
}

export function pushConfigured() {
  return Boolean(VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

const HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];

/** Sólo servicios push reales: el servidor hará peticiones a esta URL. */
export function isPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}

/** Envía a todos los dispositivos de una persona y limpia los que ya no existen. Devuelve cuántos lo recibieron. */
export async function sendPush(admin: AdminClient, userId: string, payload: PushPayload) {
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY ?? "");
  const { data } = await admin.from("push_subscriptions").select("*").eq("user_id", userId);
  let delivered = 0;
  await Promise.all(
    (data ?? []).map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86_400, timeout: 10_000 },
        );
        delivered++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
        else console.error("[push]", status ?? error);
      }
    }),
  );
  return delivered;
}
