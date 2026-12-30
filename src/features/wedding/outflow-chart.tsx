"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, ChartCard, ChartTooltip, formatAxis } from "@/components/shared/chart";
import { formatDate, formatMonth, monthKey } from "@/lib/dates";
import { outflowByMonth, type PaymentLike } from "./totals";

/** "2027-03" → "mar 27". */
const shortMonth = (key: string) => formatDate(`${key}-01`).replace(/^1 /, "").replace(/ 20/, " ");

export function OutflowChart({ payments, today, weddingDate }: { payments: PaymentLike[]; today: string; weddingDate: string }) {
  const data = outflowByMonth(payments, monthKey(today), monthKey(weddingDate));
  if (!data.some((d) => d.paid || d.pending)) return null;
  return (
    <ChartCard
      className="px-4 sm:px-5"
      title="Salidas por mes"
      description="Hasta la boda; lo vencido cuenta en el mes actual."
      legend={[{ label: "Pagado", color: "var(--chart-3)" }, { label: "Pendiente", color: "var(--chart-1)" }]}
      table={{ head: ["Mes", "Pagado", "Pendiente"], rows: data.map((d) => [formatMonth(d.month), d.paid, d.pending]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="month" tickFormatter={shortMonth} minTickGap={8} {...axisProps} />
          <YAxis width={44} tickFormatter={formatAxis} {...axisProps} />
          <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip formatLabel={formatMonth} />} />
          <Bar dataKey="paid" name="Pagado" stackId="m" fill="var(--chart-3)" stroke="var(--popover)" strokeWidth={2} maxBarSize={24} isAnimationActive={false} />
          <Bar dataKey="pending" name="Pendiente" stackId="m" fill="var(--chart-1)" stroke="var(--popover)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
