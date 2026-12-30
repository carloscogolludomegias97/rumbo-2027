import type { NextRequest } from "next/server";
import { addDaysStr, zonedToUtc } from "@/lib/dates";
import { getAdminClient } from "@/lib/supabase/admin";
import { feedICS } from "@/lib/sync/ical";
import type { EventData } from "@/lib/sync/types";

/** Feed .ics de sólo lectura. El token secreto de la URL identifica a la persona. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, "");
  if (!/^[0-9a-f]{48}$/.test(token)) return new Response("No encontrado", { status: 404 });
  const admin = getAdminClient();
  const { data: feed } = await admin.from("calendar_feeds").select("user_id").eq("token", token).maybeSingle();
  if (!feed) return new Response("No encontrado", { status: 404 });
  const { data: member } = await admin.from("household_members").select("household_id").eq("user_id", feed.user_id).single();
  if (!member) return new Response("No encontrado", { status: 404 });

  // El cliente admin salta RLS: misma regla de visibilidad, aplicada a mano.
  const visible = `created_by.eq.${feed.user_id},visibility.eq.shared`;
  const since = new Date(Date.now() - 180 * 86_400_000).toISOString();
  const [events, tasks] = await Promise.all([
    admin.from("events").select("*").eq("household_id", member.household_id).or(visible).or(`ends_at.gte.${since},rrule.not.is.null`).limit(1000),
    admin.from("tasks").select("*").eq("household_id", member.household_id).or(visible).neq("status", "done").not("due_date", "is", null).limit(1000),
  ]);
  if (events.error || tasks.error) return new Response("Inténtalo más tarde", { status: 503 });

  const items: { uid: string; data: EventData }[] = events.data.map((e) => ({ uid: `${e.id}@rumbo`, data: e }));
  for (const t of tasks.data) {
    if (!t.due_date) continue;
    const start = zonedToUtc(t.due_date, t.due_time?.slice(0, 5));
    items.push({
      uid: `tarea-${t.id}@rumbo`,
      data: {
        title: `Tarea: ${t.title}`, description: t.notes, location: null, all_day: !t.due_time, rrule: null, exdates: [],
        starts_at: start.toISOString(),
        ends_at: (t.due_time ? new Date(start.getTime() + 1_800_000) : zonedToUtc(addDaysStr(t.due_date, 1))).toISOString(),
      },
    });
  }
  return new Response(feedICS("Rumbo 2027", items), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="rumbo-2027.ics"',
      "cache-control": "private, max-age=900",
    },
  });
}
