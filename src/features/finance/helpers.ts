import { addMonthsStr, formatMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import type { Enums } from "@/lib/supabase/database.types";

export type Scope = "all" | Enums<"visibility">;

export const inScope = <T extends { visibility: Enums<"visibility"> }>(list: T[], scope: Scope) =>
  scope === "all" ? list : list.filter((x) => x.visibility === scope);

/** "2027-01" + -1 → "2026-12". */
export const addMonth = (month: string, n: number) => addMonthsStr(`${month}-01`, n).slice(0, 7);

export const monthName = (month: string) => formatMonth(month).split(" de ")[0];

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const shortMonth = (month: string) => monthName(month).slice(0, 3);

/** «120,00 € más que en noviembre». */
export function compareWords(current: number, previous: number, previousMonth: string) {
  const name = monthName(previousMonth);
  const diff = Math.round((current - previous) * 100) / 100;
  if (diff === 0) return `Igual que en ${name}`;
  return `${formatMoney(Math.abs(diff))} ${diff > 0 ? "más" : "menos"} que en ${name}`;
}
