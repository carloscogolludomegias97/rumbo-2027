"use client";

import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, ChartTooltip, axisProps, formatAxis } from "@/components/shared/chart";
import { addMonthsStr, formatMonth, monthKey, todayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/format";

const shortMonth = (key: string) => `${formatMonth(key).slice(0, 3)} ${key.slice(2, 4)}`;

export function SavingsChart({
  contributions, total, targetDate,
}: { contributions: { amount: number; date: string }[]; total: number; targetDate: string }) {
  const data = useMemo(() => {
    if (contributions.length === 0) return [];
    const now = monthKey(todayStr());
    const first = contributions.reduce((m, c) => (c.date < m ? c.date : m), contributions[0].date);
    const start = monthKey(first) < now ? monthKey(first) : now;
    const target = monthKey(targetDate);
    const end = target > now ? target : now;
    const keys: string[] = [];
    for (let k = start; k <= end && keys.length < 240; k = monthKey(addMonthsStr(`${k}-01`, 1))) keys.push(k);
    const saved = keys.map((k) => contributions.filter((c) => monthKey(c.date) <= k).reduce((n, c) => n + c.amount, 0));
    // Línea recta desde el primer mes hasta el total en el mes de la entrega.
    const goalIndex = Math.max(0, keys.indexOf(target));
    return keys.map((month, i) => ({
      month,
      saved: month <= now ? Math.round(saved[i] * 100) / 100 : null,
      needed: i >= goalIndex ? total : Math.round((saved[0] + ((total - saved[0]) * i) / goalIndex) * 100) / 100,
    }));
  }, [contributions, total, targetDate]);

  if (data.length < 2) return null;
  return (
    <ChartCard
      title="Ahorro acumulado"
      description="Comparado con el ritmo constante para llegar al total en la entrega"
      legend={[{ label: "Ahorrado", color: "var(--chart-1)" }, { label: "Ritmo necesario", color: "var(--chart-2)" }]}
      table={{
        head: ["Mes", "Ahorrado", "Necesario"],
        rows: data.map((d) => [formatMonth(d.month), d.saved === null ? "" : formatMoney(d.saved), d.needed]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="month" {...axisProps} tickFormatter={shortMonth} minTickGap={24} />
          <YAxis {...axisProps} tickFormatter={formatAxis} width={52} />
          <Tooltip content={<ChartTooltip formatLabel={formatMonth} />} />
          <Line dataKey="saved" name="Ahorrado" stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          <Line dataKey="needed" name="Ritmo necesario" stroke="var(--chart-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
