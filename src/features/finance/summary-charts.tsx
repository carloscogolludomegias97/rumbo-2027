"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, ChartCard, chartColor, ChartTooltip, formatAxis } from "@/components/shared/chart";
import { Card } from "@/components/ui/card";
import { inMonth, spendByCategory, yearSeries } from "@/lib/calc/finance";
import type { Row } from "@/lib/data/tables";
import { formatMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { capitalize, shortMonth } from "./helpers";

export function SummaryCharts({
  list, categories, month,
}: { list: Row<"transactions">[]; categories: Row<"categories">[]; month: string }) {
  const year = Number(month.slice(0, 4));
  const series = yearSeries(list, year).map((p) => ({ ...p, label: shortMonth(p.month) }));
  const spend = spendByCategory(inMonth(list, month)).map((s) => {
    const c = categories.find((x) => x.id === s.categoryId);
    return { name: c?.name ?? "Sin categoría", amount: s.amount, color: c ? chartColor(c.color_slot) : "var(--muted-foreground)" };
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title={`Flujo de caja ${year}`}
        legend={[{ label: "Ingresos", color: "var(--chart-1)" }, { label: "Gastos", color: "var(--chart-2)" }]}
        table={{ head: ["Mes", "Ingresos", "Gastos"], rows: series.map((p) => [capitalize(p.label), p.income, p.expense]) }}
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

      <ChartCard
        title="Ahorro neto acumulado"
        description={`Desde enero de ${year}`}
        table={{ head: ["Mes", "Acumulado"], rows: series.map((p) => [capitalize(p.label), p.cumulative]) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} width={44} tickFormatter={formatAxis} />
            <Tooltip content={<ChartTooltip />} />
            <Line dataKey="cumulative" name="Acumulado" stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {spend.length === 0 ? (
        <Card className="px-4 text-sm text-muted-foreground sm:px-5 lg:col-span-2">
          No hay gastos en {formatMonth(month)}.
        </Card>
      ) : (
        <ChartCard
          className="lg:col-span-2"
          title={`Gasto por categoría en ${formatMonth(month)}`}
          height={Math.max(120, spend.length * 36 + 16)}
          table={{ head: ["Categoría", "Gasto"], rows: spend.map((s) => [s.name, s.amount]) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={spend} layout="vertical" margin={{ right: 80 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" {...axisProps} width={120} interval={0} />
              <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip />} />
              <Bar dataKey="amount" name="Gasto" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                {spend.map((s) => <Cell key={s.name} fill={s.color} />)}
                <LabelList
                  dataKey="amount"
                  position="right"
                  formatter={(v) => formatMoney(Number(v), { decimals: 0 })}
                  style={{ fill: "var(--foreground)", fontSize: 12 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}
    </div>
  );
}
