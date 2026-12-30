"use client";

import { motion } from "framer-motion";
import { Check, CircleDashed, CircleDotDashed } from "lucide-react";
import type { CostLine, HouseBudget } from "@/lib/calc/house";
import { formatMoney, formatPercent } from "@/lib/format";

const GROUPS: { id: CostLine["group"]; label: string; color: string }[] = [
  { id: "entrada", label: "Entrada", color: "var(--chart-1)" },
  { id: "impuestos", label: "Impuestos", color: "var(--chart-2)" },
  { id: "gastos", label: "Gastos", color: "var(--chart-3)" },
  { id: "colchon", label: "Colchón", color: "var(--chart-4)" },
];

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Barra del total por grupos y desglose; lo ahorrado cubre los costes en orden. */
export function MoneyBreakdown({ budget, saved, taxName }: { budget: HouseBudget; saved: number; taxName: string }) {
  // Cuánto de cada línea cubre lo ahorrado, recorriéndolas de izquierda a derecha.
  const lines = budget.lines.map((line, i) => {
    const before = budget.lines.slice(0, i).reduce((n, l) => n + l.amount, 0);
    return {
      ...line,
      label: line.id === "vat" ? `${taxName} de obra nueva` : line.label,
      covered: Math.min(line.amount, Math.max(0, Math.round((saved - before) * 100) / 100)),
    };
  });
  const groups = GROUPS.map((g) => {
    const own = lines.filter((l) => l.group === g.id);
    const amount = own.reduce((n, l) => n + l.amount, 0);
    const covered = own.reduce((n, l) => n + l.covered, 0);
    return { ...g, amount, ratio: amount > 0 ? clamp(covered / amount) : 0 };
  }).filter((g) => g.amount > 0);
  const ratio = budget.totalNeeded > 0 ? clamp(saved / budget.totalNeeded) : 0;

  return (
    <div className="space-y-4">
      <div
        role="img"
        aria-label={`Cubierto el ${formatPercent(ratio * 100)} del total necesario`}
        className="flex h-9 w-full gap-0.5 overflow-hidden rounded-xl"
      >
        {groups.map((g) => (
          <div
            key={g.id}
            className="relative min-w-1 overflow-hidden"
            style={{ flexGrow: g.amount, flexBasis: 0, background: `color-mix(in oklab, ${g.color} 22%, transparent)` }}
          >
            <motion.div
              className="absolute inset-y-0 left-0"
              style={{ background: g.color }}
              initial={false}
              animate={{ width: `${g.ratio * 100}%` }}
            />
          </div>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-4">
        {groups.map((g) => (
          <li key={g.id} className="min-w-0">
            <p className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: g.color }} aria-hidden />
              {g.label}
            </p>
            <p className="nums font-medium">{formatMoney(g.amount, { decimals: 0 })}</p>
            <p className="nums text-xs text-muted-foreground">{formatPercent(g.ratio * 100, 0)} cubierto</p>
          </li>
        ))}
      </ul>
      <table className="w-full text-sm">
        <caption className="sr-only">Desglose del dinero necesario</caption>
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="py-1 text-left font-medium">Concepto</th>
            <th className="py-1 text-right font-medium">Importe</th>
            <th className="py-1 pl-3 text-right font-medium">Estado</th>
          </tr>
        </thead>
        <tbody>
          {lines.filter((l) => l.amount > 0).map((l) => (
            <tr key={l.id} className="border-t">
              <td className="py-2 pr-2">{l.label}</td>
              <td className="nums py-2 text-right whitespace-nowrap">{formatMoney(l.amount)}</td>
              <td className="py-2 pl-3 text-right text-xs">
                {l.covered >= l.amount ? (
                  <span className="inline-flex items-center gap-1 text-success"><Check className="size-3.5" aria-hidden />Cubierto</span>
                ) : l.covered > 0 ? (
                  <span className="nums inline-flex items-center gap-1 text-warning">
                    <CircleDotDashed className="size-3.5" aria-hidden />
                    {formatPercent((l.covered / l.amount) * 100, 0)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-muted-foreground"><CircleDashed className="size-3.5" aria-hidden />Pendiente</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
