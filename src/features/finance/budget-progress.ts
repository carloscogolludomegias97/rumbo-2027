import { budgetState, inMonth, type BudgetState } from "@/lib/calc/finance";
import type { Row } from "@/lib/data/tables";
import { formatMoney } from "@/lib/format";

export interface BudgetLine {
  budget: Row<"budgets">;
  spent: number;
  state: BudgetState;
  message: string;
}

/**
 * Un presupuesto compartido cuenta los gastos compartidos de la categoría;
 * uno personal, los personales propios (los ajenos no llegan por RLS).
 */
export function budgetProgress(budgets: Row<"budgets">[], tx: Row<"transactions">[], month: string): BudgetLine[] {
  const monthly = inMonth(tx, month);
  return budgets.map((budget) => {
    const cents = monthly.reduce(
      (n, t) =>
        t.kind === "expense" && t.category_id === budget.category_id && t.visibility === budget.visibility
          ? n + Math.round(t.amount * 100)
          : n,
      0,
    );
    const spent = cents / 100;
    const state = budgetState(spent, budget.monthly_amount);
    const left = Math.round(budget.monthly_amount * 100 - cents) / 100;
    const message =
      left < 0 ? `Superado en ${formatMoney(-left)}`
      : left === 0 ? "Límite alcanzado"
      : state === "warning" ? `Queda poco: ${formatMoney(left)}`
      : `Quedan ${formatMoney(left)}`;
    return { budget, spent, state, message };
  });
}
