"use client";

import { AlertTriangle, CircleAlert, Receipt } from "lucide-react";
import { useMemo } from "react";
import { Money, Stat } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, formatDate, todayStr } from "@/lib/dates";
import { inMonth, occurrences, totals } from "@/lib/calc/finance";
import { formatMoney } from "@/lib/format";
import { budgetProgress } from "./budget-progress";
import { addMonth, compareWords, inScope, type Scope } from "./helpers";
import { SummaryCharts } from "./summary-charts";

export function SummaryTab({ scope, month, onAdd }: { scope: Scope; month: string; onAdd: () => void }) {
  const { rows: tx } = useTable("transactions");
  const { rows: categories } = useTable("categories");
  const { rows: budgets } = useTable("budgets");
  const { rows: recurring } = useTable("recurring");
  const today = useMemo(() => todayStr(), []);

  const list = useMemo(() => inScope(tx, scope), [tx, scope]);
  const previous = addMonth(month, -1);
  const now = totals(inMonth(list, month));
  const before = totals(inMonth(list, previous));
  const hasPrevious = inMonth(list, previous).length > 0;
  const note = (a: number, b: number) => (hasPrevious ? compareWords(a, b, previous) : "Sin datos del mes anterior");

  const alerts = budgetProgress(inScope(budgets, scope), tx, month).filter((b) => b.state !== "ok");
  const upcoming = useMemo(
    () =>
      inScope(recurring, scope)
        .flatMap((r) => occurrences(r, today, addDaysStr(today, 30)).map((date) => ({ r, date })))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [recurring, scope, today],
  );

  if (list.length === 0 && upcoming.length === 0)
    return (
      <Card>
        <EmptyState
          icon={Receipt}
          title="Todavía no hay movimientos"
          description="Añade el primero o importa el extracto de tu banco para ver el resumen."
          action={<Button onClick={onAdd}>Añadir movimiento</Button>}
        />
      </Card>
    );

  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-1 gap-4 px-4 sm:grid-cols-3 sm:px-5">
        <Stat label="Ingresos" value={formatMoney(now.income)} note={note(now.income, before.income)} />
        <Stat label="Gastos" value={formatMoney(now.expense)} note={note(now.expense, before.expense)} />
        <Stat label="Ahorro neto" value={formatMoney(now.net, { signed: true })} note={note(now.net, before.net)} />
      </Card>

      <SummaryCharts list={list} categories={categories} month={month} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="gap-1 px-4 sm:px-5">
          <h3 className="font-semibold">Presupuestos al límite</h3>
          {alerts.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">Ningún presupuesto está cerca del límite este mes.</p>
          ) : (
            <ul className="divide-y">
              {alerts.map((b) => (
                <li key={b.budget.id} className="flex items-center gap-2 py-2.5 text-sm">
                  {b.state === "over" ? (
                    <CircleAlert className="size-4 text-destructive" aria-hidden />
                  ) : (
                    <AlertTriangle className="size-4 text-warning" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1 truncate">{categories.find((c) => c.id === b.budget.category_id)?.name ?? "Categoría"}</span>
                  <span className={b.state === "over" ? "nums text-destructive" : "nums text-warning"}>{b.message}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="gap-1 px-4 sm:px-5">
          <h3 className="font-semibold">Próximos 30 días</h3>
          {upcoming.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">No hay cargos recurrentes previstos.</p>
          ) : (
            <ul className="divide-y">
              {upcoming.slice(0, 8).map(({ r, date }) => (
                <li key={`${r.id}-${date}`} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="nums w-14 shrink-0 text-muted-foreground">{formatDate(date, "short")}</span>
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  <Money value={r.kind === "income" ? r.amount : -r.amount} signed={r.kind === "income"} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
