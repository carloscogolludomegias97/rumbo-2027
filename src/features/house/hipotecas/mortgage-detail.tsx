"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, ChartTooltip, axisProps, formatAxis } from "@/components/shared/chart";
import { OptionSelect, Segmented } from "@/components/shared/controls";
import { formatMoney } from "@/lib/format";
import { AmortizationTable } from "./amortization-table";
import type { Evaluated } from "./offers";

const yearLabel = (y: string) => `Año ${y}`;

export function MortgageDetail({ items }: { items: Evaluated[] }) {
  const [view, setView] = useState<"balance" | "split">("balance");
  const [chosen, setChosen] = useState<string>();
  const current = items.find((i) => i.offer.id === chosen) ?? items[0];
  const options = useMemo(() => Object.fromEntries(items.map((i) => [i.offer.id, i.offer.bank])), [items]);

  const balances = useMemo(() => {
    const length = Math.max(0, ...items.map((i) => i.result.years.length));
    return Array.from({ length: length + 1 }, (_, year) => {
      const point: Record<string, number> = { year };
      for (const i of items) {
        const value = year === 0 ? i.offer.principal : i.result.years[year - 1]?.balance;
        if (value !== undefined) point[i.offer.id] = Math.round(value * 100) / 100;
      }
      return point;
    });
  }, [items]);

  if (!current) return null;
  const picker = items.length > 1 ? (
    <div className="max-w-xs">
      <OptionSelect aria-label="Oferta" value={current.offer.id} onChange={setChosen} options={options} />
    </div>
  ) : null;

  return (
    <>
      <Segmented
        label="Gráfica"
        className="w-full sm:w-fit"
        value={view}
        onChange={setView}
        options={[{ value: "balance", label: "Capital pendiente" }, { value: "split", label: "Intereses y capital" }]}
      />
      {view === "balance" ? (
        <ChartCard
          title="Capital pendiente"
          description="Lo que queda por devolver al final de cada año"
          legend={items.map((i) => ({ label: i.offer.bank, color: i.color }))}
          table={{
            head: ["Año", ...items.map((i) => i.offer.bank)],
            rows: balances.map((p) => [String(p.year), ...items.map((i) => (i.offer.id in p ? p[i.offer.id] : ""))]),
          }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={balances} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="year" {...axisProps} minTickGap={20} />
              <YAxis {...axisProps} tickFormatter={formatAxis} width={52} />
              <Tooltip content={<ChartTooltip formatLabel={yearLabel} />} />
              {items.map((i) => (
                <Line key={i.offer.id} dataKey={i.offer.id} name={i.offer.bank} stroke={i.color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      ) : (
        <>
          {picker}
          <ChartCard
            title={`Intereses y capital: ${current.offer.bank}`}
            description="Reparto de lo pagado cada año"
            legend={[{ label: "Capital", color: "var(--chart-1)" }, { label: "Intereses", color: "var(--chart-2)" }]}
            table={{
              head: ["Año", "Capital", "Intereses"],
              rows: current.result.years.map((y) => [String(y.year), formatMoney(y.principal), formatMoney(y.interest)]),
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={current.result.years} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="year" {...axisProps} minTickGap={20} />
                <YAxis {...axisProps} tickFormatter={formatAxis} width={52} />
                <Tooltip content={<ChartTooltip formatLabel={yearLabel} />} cursor={{ fill: "var(--muted)" }} />
                <Bar dataKey="principal" name="Capital" stackId="a" fill="var(--chart-1)" stroke="var(--popover)" strokeWidth={1} maxBarSize={24} isAnimationActive={false} />
                <Bar dataKey="interest" name="Intereses" stackId="a" fill="var(--chart-2)" stroke="var(--popover)" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </>
      )}
      <AmortizationTable item={current} picker={view === "balance" ? picker : null} />
    </>
  );
}
