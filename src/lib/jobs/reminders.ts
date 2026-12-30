import { occurrences } from "@/lib/calc/finance";
import { addDaysStr, relativeDay } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";

export interface Reminder {
  /** Identifica el aviso: no se envía dos veces. */
  key: string;
  title: string;
  body: string;
  url: string;
}

export interface ReminderData {
  userId: string;
  settings: Pick<Tables<"notification_settings">, "tasks" | "wedding_payments" | "house_payments" | "recurring" | "lead_days">;
  tasks: Pick<Tables<"tasks">, "id" | "title" | "due_date" | "remind_days" | "status" | "assignee_id">[];
  weddingPayments: (Pick<Tables<"wedding_payments">, "id" | "concept" | "amount" | "due_date" | "paid_date" | "remind_days"> & { item?: string })[];
  housePayments: Pick<Tables<"house_payments">, "id" | "concept" | "amount" | "due_date" | "paid_date">[];
  recurring: Pick<Tables<"recurring">, "id" | "name" | "kind" | "amount" | "frequency" | "start_date" | "end_date" | "active">[];
}

/** Avisos que tocan hoy. Si un día falla el cron, el aviso sale al siguiente mientras no haya vencido. */
export function dueReminders(d: ReminderData, today: string): Reminder[] {
  const out: Reminder[] = [];
  const inWindow = (due: string, days: number) => addDaysStr(due, -days) <= today && due >= today;
  const when = (due: string) => relativeDay(due, today).toLowerCase();

  if (d.settings.tasks) {
    for (const t of d.tasks) {
      if (t.status === "done" || !t.due_date || t.remind_days === null) continue;
      if (t.assignee_id && t.assignee_id !== d.userId) continue;
      if (inWindow(t.due_date, t.remind_days)) {
        out.push({ key: `task:${t.id}:${t.due_date}`, title: t.title, body: `Vence ${when(t.due_date)}`, url: "/tareas" });
      }
    }
  }
  if (d.settings.wedding_payments) {
    for (const p of d.weddingPayments) {
      if (p.paid_date || !inWindow(p.due_date, p.remind_days)) continue;
      out.push({
        key: `wedding:${p.id}:${p.due_date}`,
        title: `Pago de la boda: ${formatMoney(p.amount)}`,
        body: `${p.item ? `${p.item}, ` : ""}${p.concept}. Vence ${when(p.due_date)}`,
        url: "/boda?vista=pagos",
      });
    }
  }
  if (d.settings.house_payments) {
    for (const p of d.housePayments) {
      if (p.paid_date || !inWindow(p.due_date, d.settings.lead_days)) continue;
      out.push({
        key: `house:${p.id}:${p.due_date}`, title: `Pago de la casa: ${formatMoney(p.amount)}`,
        body: `${p.concept}. Vence ${when(p.due_date)}`, url: "/casa",
      });
    }
  }
  if (d.settings.recurring) {
    for (const r of d.recurring) {
      if (r.kind !== "expense") continue;
      for (const date of occurrences(r, today, addDaysStr(today, d.settings.lead_days))) {
        out.push({
          key: `recurring:${r.id}:${date}`, title: `${r.name}: ${formatMoney(r.amount)}`,
          body: `Se cobra ${when(date)}`, url: "/finanzas?vista=recurrentes",
        });
      }
    }
  }
  return out;
}
