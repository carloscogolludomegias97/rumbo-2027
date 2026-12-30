import type { Enums, Tables } from "@/lib/supabase/database.types";

type Tx = Pick<Tables<"transactions">, "amount" | "kind" | "date" | "category_id" | "visibility" | "paid_by" | "split">;
type Recurring = Pick<Tables<"recurring">, "amount" | "kind" | "frequency" | "start_date" | "end_date" | "active">;

export interface MemberIncome {
  id: string;
  monthlyIncome: number;
}

export interface Totals {
  income: number;
  expense: number;
  net: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function totals(list: Pick<Tx, "amount" | "kind">[]): Totals {
  let income = 0;
  let expense = 0;
  for (const t of list) {
    if (t.kind === "income") income += t.amount;
    else expense += t.amount;
  }
  return { income: cents(income), expense: cents(expense), net: cents(income - expense) };
}

export const inMonth = <T extends { date: string }>(list: T[], month: string) =>
  list.filter((t) => t.date.startsWith(month));

export interface MonthPoint extends Totals {
  /** 'AAAA-MM' */
  month: string;
  /** Ahorro neto acumulado desde enero de ese año. */
  cumulative: number;
}

export function yearSeries(list: Tx[], year: number): MonthPoint[] {
  let cumulative = 0;
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    const t = totals(inMonth(list, month));
    cumulative = cents(cumulative + t.net);
    return { month, ...t, cumulative };
  });
}

/** Gasto por categoría, de mayor a menor. La clave null agrupa lo que no tiene categoría. */
export function spendByCategory(list: Tx[]) {
  const map = new Map<string | null, number>();
  for (const t of list) if (t.kind === "expense") map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount);
  return [...map].map(([categoryId, amount]) => ({ categoryId, amount: cents(amount) })).sort((a, b) => b.amount - a.amount);
}

export type BudgetState = "ok" | "warning" | "over";
export function budgetState(spent: number, limit: number): BudgetState {
  const ratio = limit > 0 ? spent / limit : 0;
  return ratio >= 1 ? "over" : ratio >= 0.8 ? "warning" : "ok";
}

// ── Reparto entre los dos ──

/** Fracción (0–1) que asume cada miembro según el modo de reparto. */
export function shares(members: MemberIncome[], mode: Enums<"split_mode">): Map<string, number> {
  const total = members.reduce((n, m) => n + m.monthlyIncome, 0);
  const equal = mode === "equal" || total <= 0;
  return new Map(members.map((m) => [m.id, equal ? 1 / members.length : m.monthlyIncome / total]));
}

export interface SplitSummary {
  sharedTotal: number;
  perMember: { id: string; paid: number; owes: number; balance: number }[];
  /** Transferencia que deja las cuentas a cero, o null si ya lo están. */
  transfer: { from: string; to: string; amount: number } | null;
}

/**
 * Cuentas de los gastos compartidos. Los pagados desde la cuenta común
 * (paid_by = null) suman al total pero no generan deuda.
 */
export function splitSummary(
  list: Tx[],
  settlements: Pick<Tables<"settlements">, "from_user" | "to_user" | "amount">[],
  members: MemberIncome[],
  defaultMode: Enums<"split_mode">,
): SplitSummary {
  const acc = new Map(members.map((m) => [m.id, { paid: 0, owes: 0, settled: 0 }]));
  let sharedTotal = 0;
  for (const t of list) {
    if (t.visibility !== "shared" || t.kind !== "expense") continue;
    sharedTotal += t.amount;
    const payer = t.paid_by ? acc.get(t.paid_by) : undefined;
    if (!payer) continue;
    payer.paid += t.amount;
    for (const [id, fraction] of shares(members, t.split ?? defaultMode)) {
      const m = acc.get(id);
      if (m) m.owes += t.amount * fraction;
    }
  }
  for (const s of settlements) {
    const from = acc.get(s.from_user);
    const to = acc.get(s.to_user);
    if (!from || !to) continue;
    from.settled += s.amount;
    to.settled -= s.amount;
  }
  const perMember = [...acc].map(([id, a]) => ({
    id,
    paid: cents(a.paid),
    owes: cents(a.owes),
    balance: cents(a.paid - a.owes + a.settled),
  }));
  const debtor = perMember.find((m) => m.balance < -0.004);
  const creditor = perMember.find((m) => m.balance > 0.004);
  return {
    sharedTotal: cents(sharedTotal),
    perMember,
    transfer:
      debtor && creditor
        ? { from: debtor.id, to: creditor.id, amount: cents(Math.min(-debtor.balance, creditor.balance)) }
        : null,
  };
}

// ── Recurrentes ──

const MONTHS: Partial<Record<Enums<"frequency">, number>> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

function shift(date: string, frequency: Enums<"frequency">, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const months = MONTHS[frequency];
  if (months === undefined) return new Date(Date.UTC(y, m - 1, d + 7 * n)).toISOString().slice(0, 10);
  // Desde el ancla: un cargo del día 31 cae el 28 en febrero y vuelve al 31 en marzo.
  const first = new Date(Date.UTC(y, m - 1 + months * n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/** Fechas de cargo entre from y to, ambos incluidos ('AAAA-MM-DD'). */
export function occurrences(r: Recurring, from: string, to: string): string[] {
  if (!r.active) return [];
  const end = r.end_date && r.end_date < to ? r.end_date : to;
  const out: string[] = [];
  for (let n = 0; n < 5000; n++) {
    const date = shift(r.start_date, r.frequency, n);
    if (date > end) break;
    if (date >= from) out.push(date);
  }
  return out;
}

export function yearlyCost(r: Recurring, year: number) {
  return cents(occurrences(r, `${year}-01-01`, `${year}-12-31`).length * r.amount);
}

/** Patrimonio de hoy + ahorro mensual medio, mes a mes. */
export function projectNetWorth(current: number, monthlySaving: number, startMonth: string, months: number) {
  const [y, m] = startMonth.split("-").map(Number);
  return Array.from({ length: months + 1 }, (_, i) => ({
    month: new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7),
    value: cents(current + monthlySaving * i),
  }));
}
