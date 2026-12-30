import "server-only";
import { occurrences } from "@/lib/calc/finance";
import { addDaysStr, todayStr } from "@/lib/dates";
import { pushConfigured, sendPush } from "@/lib/push/send";
import type { AdminClient } from "@/lib/supabase/admin";
import { syncAccount } from "@/lib/sync/engine";
import { dueReminders } from "./reminders";

/** Crea los movimientos de los recurrentes automáticos que tocan. */
export async function createRecurring(admin: AdminClient, today = todayStr()) {
  const { data, error } = await admin.from("recurring").select("*").eq("active", true).eq("auto_create", true).lt("materialized_until", today);
  if (error) throw new Error(error.message);
  let created = 0;
  for (const r of data) {
    const rows = occurrences(r, addDaysStr(r.materialized_until, 1), today).map((date) => ({
      household_id: r.household_id, created_by: r.created_by, visibility: r.visibility, kind: r.kind, amount: r.amount, date,
      description: r.name, category_id: r.category_id, paid_by: r.paid_by, source: "recurring", recurring_id: r.id,
    }));
    if (rows.length > 0) {
      const inserted = await admin.from("transactions").upsert(rows, { onConflict: "recurring_id,date", ignoreDuplicates: true });
      if (inserted.error) {
        console.error("[recurrentes]", r.id, inserted.error.message);
        continue;
      }
      created += rows.length;
    }
    await admin.from("recurring").update({ materialized_until: today }).eq("id", r.id);
  }
  return created;
}

export async function sendReminders(admin: AdminClient, today = todayStr()) {
  if (!pushConfigured()) return 0;
  const { data: devices } = await admin.from("push_subscriptions").select("user_id");
  let sent = 0;
  for (const userId of new Set((devices ?? []).map((d) => d.user_id))) {
    const [{ data: member }, { data: settings }] = await Promise.all([
      admin.from("household_members").select("household_id").eq("user_id", userId).single(),
      admin.from("notification_settings").select("*").eq("user_id", userId).maybeSingle(),
    ]);
    if (!member || !settings) continue;
    // Igual que RLS: lo propio y lo compartido de su hogar.
    const visible = `created_by.eq.${userId},visibility.eq.shared`;
    const h = member.household_id;
    const horizon = addDaysStr(today, 61);
    const [tasks, wedding, house, recurring] = await Promise.all([
      admin.from("tasks").select("*").eq("household_id", h).or(visible).neq("status", "done").gte("due_date", today).lte("due_date", horizon),
      admin.from("wedding_payments").select("*, wedding_items(name, status)").eq("household_id", h).or(visible).is("paid_date", null).gte("due_date", today).lte("due_date", horizon),
      admin.from("house_payments").select("*").eq("household_id", h).or(visible).is("paid_date", null).gte("due_date", today).lte("due_date", horizon),
      admin.from("recurring").select("*").eq("household_id", h).or(visible).eq("active", true),
    ]);
    const reminders = dueReminders(
      {
        userId, settings, tasks: tasks.data ?? [], housePayments: house.data ?? [], recurring: recurring.data ?? [],
        weddingPayments: (wedding.data ?? []).filter((p) => p.wedding_items?.status !== "discarded").map((p) => ({ ...p, item: p.wedding_items?.name })),
      },
      today,
    );
    for (const r of reminders) {
      // Se reserva la clave antes de enviar: dos ejecuciones a la vez no duplican.
      const { error } = await admin.from("notification_log").insert({ user_id: userId, key: r.key });
      if (error) continue;
      if ((await sendPush(admin, userId, { title: r.title, body: r.body, url: r.url, tag: r.key })) > 0) sent++;
      else await admin.from("notification_log").delete().eq("user_id", userId).eq("key", r.key);
    }
  }
  await admin.from("notification_log").delete().lt("sent_at", new Date(Date.now() - 120 * 86_400_000).toISOString());
  return sent;
}

export async function syncAll(admin: AdminClient, deadline: number) {
  // Las que llevan más tiempo sin sincronizar, primero.
  const { data } = await admin.from("calendar_accounts").select("id").neq("status", "reauth").order("last_synced_at", { nullsFirst: true });
  let done = 0;
  for (const a of data ?? []) {
    if (Date.now() > deadline - 5_000) break;
    await syncAccount(admin, a.id, { deadline });
    done++;
  }
  return done;
}
