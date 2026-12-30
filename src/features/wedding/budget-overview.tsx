import { CircleCheck, TriangleAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WeddingTotals } from "./totals";

/** Tres barras en una misma escala, con la marca del presupuesto total. */
export function BudgetOverview({ totals, budget, guests }: { totals: WeddingTotals; budget: number; guests: number }) {
  const scale = Math.max(budget, totals.committed, totals.budgeted, totals.paid, 1);
  const rows = [
    { label: "Presupuestado", value: totals.budgeted, color: "var(--chart-1)" },
    { label: "Contratado", value: totals.contracted, color: "var(--chart-2)" },
    { label: "Pagado", value: totals.paid, color: "var(--chart-3)" },
  ];
  const free = Math.round((budget - totals.committed) * 100) / 100;
  const over = free < 0;
  const Icon = over ? TriangleAlert : CircleCheck;
  const perGuest = totals.committed || budget;

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="font-semibold">Presupuesto</h2>
          <p className="nums text-sm text-muted-foreground">Máximo {formatMoney(budget)}</p>
        </div>
        <dl className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label}>
              <div className="flex justify-between gap-3 text-sm">
                <dt className="text-muted-foreground">{r.label}</dt>
                <dd className="nums font-medium">{formatMoney(r.value)}</dd>
              </div>
              <div className="relative mt-1" aria-hidden>
                <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full" style={{ width: `${(r.value / scale) * 100}%`, background: r.color }} />
                </div>
                <span className="absolute -inset-y-0.5 w-0.5 -translate-x-full bg-foreground/60" style={{ left: `${(budget / scale) * 100}%` }} />
              </div>
            </div>
          ))}
        </dl>
        <p className={cn("nums flex items-start gap-1.5 text-sm", over ? "text-destructive" : "text-foreground")}>
          <Icon className={cn("mt-0.5 size-4 shrink-0", !over && "text-success")} aria-hidden />
          {over
            ? `Superáis el presupuesto en ${formatMoney(-free)}.`
            : free === 0
              ? "Todo el presupuesto está asignado."
              : `Quedan ${formatMoney(free)} sin asignar.`}
        </p>
        {guests > 0 ? (
          <p className="nums text-sm text-muted-foreground">
            {formatMoney(perGuest / guests)} por invitado {totals.committed ? "con lo asignado" : "con el presupuesto máximo"}.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
