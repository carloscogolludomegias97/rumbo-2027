"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, ChartCard, ChartTooltip, formatAxis } from "@/components/shared/chart";
import type { CategoryGroup } from "./categories";

const SERIES = [
  { key: "budgeted", label: "Presupuestado", color: "var(--chart-1)" },
  { key: "contracted", label: "Contratado", color: "var(--chart-2)" },
  { key: "paid", label: "Pagado", color: "var(--chart-3)" },
] as const;

export function BudgetChart({ groups }: { groups: CategoryGroup[] }) {
  const data = groups
    .map((g) => ({ name: g.label, budgeted: g.totals.budgeted, contracted: g.totals.contracted, paid: g.totals.paid }))
    .filter((d) => d.budgeted || d.contracted || d.paid);
  if (!data.length) return null;
  return (
    <ChartCard
      className="px-4 sm:px-5"
      title="Por categoría"
      height={data.length * 60 + 30}
      legend={SERIES.map((s) => ({ label: s.label, color: s.color }))}
      table={{
        head: ["Categoría", ...SERIES.map((s) => s.label)],
        rows: data.map((d) => [d.name, d.budgeted, d.contracted, d.paid]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" barGap={2} margin={{ right: 12 }}>
          <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
          <XAxis type="number" tickFormatter={formatAxis} {...axisProps} />
          <YAxis type="category" dataKey="name" width={104} {...axisProps} />
          <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip />} />
          {SERIES.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
