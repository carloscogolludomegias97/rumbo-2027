"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, ChartCard, ChartTooltip, formatAxis } from "@/components/shared/chart";
import { occurrences } from "@/lib/calc/finance";
import type { Row } from "@/lib/data/tables";
import { capitalize, shortMonth } from "./helpers";

export function RecurringChart({ list, year }: { list: Row<"recurring">[]; year: number }) {
  const data = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, "0")}`, income: 0, expense: 0 }));
  for (const r of list) {
    for (const date of occurrences(r, `${year}-01-01`, `${year}-12-31`)) {
      data[Number(date.slice(5, 7)) - 1][r.kind] += r.amount;
    }
  }
  const series = data.map((d) => ({ ...d, label: shortMonth(d.month) }));
  return (
    <ChartCard
      title={`Previsión ${year}`}
      description="Solo lo recurrente"
      legend={[{ label: "Ingresos", color: "var(--chart-1)" }, { label: "Gastos", color: "var(--chart-2)" }]}
      table={{ head: ["Mes", "Ingresos", "Gastos"], rows: series.map((d) => [capitalize(d.label), d.income, d.expense]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} width={44} tickFormatter={formatAxis} />
          <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip />} />
          <Bar dataKey="income" name="Ingresos" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          <Bar dataKey="expense" name="Gastos" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
