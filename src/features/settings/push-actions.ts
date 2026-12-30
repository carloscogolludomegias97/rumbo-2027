"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { isPushEndpoint, pushConfigured, sendPush } from "@/lib/push/send";
import { getAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

const subscriptionSchema = z.object({
  endpoint: z.url().max(1000).refine(isPushEndpoint),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

export async function savePushSubscription(input: unknown) {
  const user = await getUser();
  const parsed = subscriptionSchema.safeParse(input);
  if (!user || !parsed.success || !pushConfigured()) return { ok: false };
  const { endpoint, keys } = parsed.data;
  // Un navegador = una suscripción: si cambia la cuenta, la hereda la nueva.
  const { error } = await getAdminClient().from("push_subscriptions").upsert(
    { user_id: user.id, endpoint, ...keys, user_agent: ((await headers()).get("user-agent") ?? "").slice(0, 300) },
    { onConflict: "endpoint" },
  );
  return { ok: !error };
}

export async function sendTestPush() {
  const user = await getUser();
  if (!user || !pushConfigured()) return { ok: false };
  const delivered = await sendPush(getAdminClient(), user.id, {
    title: "Los avisos funcionan", body: "Así te llegarán las tareas y los pagos.", url: "/ajustes", tag: "prueba",
  });
  return { ok: delivered > 0 };
}
