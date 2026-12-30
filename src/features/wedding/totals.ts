import { addDaysStr, addMonthsStr, diffDays, monthKey, type DateStr } from "@/lib/dates";

export interface ItemLike {
  id: string;
  category: string;
  status: string;
  budgeted: number;
  contracted: number;
}

export interface PaymentLike {
  item_id: string;
  amount: number;
  due_date: string;
  paid_date: string | null;
}

export interface WeddingTotals {
  budgeted: number;
  contracted: number;
  paid: number;
  pending: number;
  committed: number;
  /** committed / budget_total; 0 si no hay presupuesto. */
  ratio: number;
}

const toCents = (n: number) => Math.round(n * 100);

export const isAlive = (item: { status: string }) => item.status !== "discarded";

export const itemCommitted = (item: ItemLike) => (item.contracted > 0 ? item.contracted : item.budgeted);

export function itemPaid(itemId: string, payments: PaymentLike[]): number {
  return payments.reduce((s, p) => (p.item_id === itemId && p.paid_date ? s + toCents(p.amount) : s), 0) / 100;
}

export const itemPending = (item: ItemLike, payments: PaymentLike[]) =>
  Math.max(0, toCents(itemCommitted(item)) - toCents(itemPaid(item.id, payments))) / 100;

/** % pagado de un proveedor sobre lo comprometido; 0 si no hay importe. */
export function paidPercent(item: ItemLike, payments: PaymentLike[]): number {
  const committed = itemCommitted(item);
  return committed > 0 ? (itemPaid(item.id, payments) / committed) * 100 : 0;
}

export function computeTotals(items: ItemLike[], payments: PaymentLike[], budgetTotal: number): WeddingTotals {
  const sum = { budgeted: 0, contracted: 0, paid: 0, pending: 0, committed: 0 };
  for (const item of items.filter(isAlive)) {
    sum.budgeted += toCents(item.budgeted);
    sum.contracted += toCents(item.contracted);
    sum.committed += toCents(itemCommitted(item));
    sum.paid += toCents(itemPaid(item.id, payments));
    sum.pending += toCents(itemPending(item, payments));
  }
  // Una señal pagada a un proveedor descartado es dinero gastado: consume presupuesto.
  for (const item of items.filter((i) => !isAlive(i))) {
    const lost = toCents(itemPaid(item.id, payments));
    sum.paid += lost;
    sum.committed += lost;
  }
  const committed = sum.committed / 100;
  return {
    budgeted: sum.budgeted / 100,
    contracted: sum.contracted / 100,
    paid: sum.paid / 100,
    pending: sum.pending / 100,
    committed,
    ratio: budgetTotal > 0 ? committed / budgetTotal : 0,
  };
}

/** Pagos sin hacer de proveedores vivos, por vencimiento. */
export function unpaidByDate<P extends PaymentLike>(items: ItemLike[], payments: P[]): P[] {
  const alive = new Set(items.filter(isAlive).map((i) => i.id));
  return payments
    .filter((p) => !p.paid_date && alive.has(p.item_id))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
}

/** Reparto del presupuesto por categorías, redondeado a 10 €. */
export function spreadBudget<C extends { share: number }>(total: number, categories: readonly C[]) {
  return categories.map((category) => ({ category, budgeted: Math.round((total * category.share) / 1000) * 10 }));
}

export interface PlanLine {
  concept: string;
  amount: number;
  due_date: DateStr;
}

const notBefore = (date: DateStr, min: DateStr) => (date < min ? min : date);

/** 30 % ahora, 40 % seis meses antes y el resto una semana antes: suma exacta al céntimo. */
export function paymentPlan(contracted: number, weddingDate: DateStr, today: DateStr): PlanLine[] {
  const total = toCents(contracted);
  const first = Math.round(total * 0.3);
  const second = Math.round(total * 0.4);
  return [
    { concept: "Señal", amount: first / 100, due_date: today },
    { concept: "Segundo pago", amount: second / 100, due_date: notBefore(addMonthsStr(weddingDate, -6), today) },
    { concept: "Pago final", amount: (total - first - second) / 100, due_date: notBefore(addDaysStr(weddingDate, -7), today) },
  ];
}

/** Lo que falta (positivo) o sobra (negativo) para cuadrar el plan, en euros. */
export function planGap(total: number, amounts: (number | null)[]): number {
  return (toCents(total) - amounts.reduce<number>((s, a) => s + toCents(a ?? 0), 0)) / 100;
}

export interface Milestone {
  id: string;
  label: string;
  monthsBefore: number;
}

/** Fecha en la que empieza un hito. La fracción de mes se entiende como una semana. */
export const milestoneStart = (weddingDate: DateStr, monthsBefore: number) =>
  monthsBefore < 1 ? addDaysStr(weddingDate, -7) : addMonthsStr(weddingDate, -monthsBefore);

/** Periodo de cada hito (en orden cronológico): hasta la víspera del siguiente. */
export function milestonePeriods<M extends Milestone>(milestones: readonly M[], weddingDate: DateStr, today: DateStr) {
  const starts = milestones.map((m) => milestoneStart(weddingDate, m.monthsBefore));
  return milestones.map((milestone, i) => {
    const start = starts[i];
    const end = i + 1 < starts.length ? addDaysStr(starts[i + 1], -1) : weddingDate;
    return { milestone, start, end, current: today >= start && today <= end };
  });
}

/** Vencimiento de una tarea de plantilla: nunca en el pasado. */
export function templateDueDate(weddingDate: DateStr, monthsBefore: number, today: DateStr): DateStr {
  const due = milestoneStart(weddingDate, monthsBefore);
  return due < today ? addDaysStr(today, 14) : due;
}

/** Tareas de plantilla sin hacer que habría que mover con la boda. */
export function shiftableTasks<T extends { title: string; project: string; status: string; due_date: string | null }>(
  tasks: T[],
  templateTitles: ReadonlySet<string>,
) {
  return tasks.filter((t) => t.project === "boda" && t.status !== "done" && t.due_date && templateTitles.has(t.title));
}

export const dateShift = (from: DateStr, to: DateStr) => diffDays(from, to);

/** Devuelve la URL sólo si es http(s); así no se enlaza nada ejecutable. */
export function safeWebUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Pagado y pendiente por mes, desde el actual hasta el de la boda (o el último pago). */
export function outflowByMonth(payments: PaymentLike[], currentMonth: string, weddingMonth: string) {
  const months = payments.map((p) => monthKey(p.paid_date ?? p.due_date));
  const paidMonths = payments.flatMap((p) => (p.paid_date ? [monthKey(p.paid_date)] : []));
  const first = [currentMonth, ...paidMonths].sort()[0];
  const last = [weddingMonth, currentMonth, ...months].sort().reverse()[0];
  const map = new Map<string, { paid: number; pending: number }>();
  for (let m = first; m <= last; m = monthKey(addMonthsStr(`${m}-01`, 1))) map.set(m, { paid: 0, pending: 0 });
  for (const p of payments) {
    const due = monthKey(p.due_date);
    const key = p.paid_date ? monthKey(p.paid_date) : due < currentMonth ? currentMonth : due;
    const bucket = map.get(key);
    if (bucket) bucket[p.paid_date ? "paid" : "pending"] += toCents(p.amount);
  }
  return [...map].map(([month, v]) => ({ month, paid: v.paid / 100, pending: v.pending / 100 }));
}
