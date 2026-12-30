"use client";

import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, ChartTooltip } from "@/components/shared/chart";
import { formatMonth } from "@/lib/dates";

const short = (m: string) => formatMonth(m).slice(0, 3);

/** Ahorro acumulado de los últimos seis meses. */
export function SavingsChart({ data }: { data: { month: string; value: number }[] }) {
  return (
    <figure>
      <figcaption className="mb-1 text-sm text-muted-foreground">Ahorro acumulado, últimos 6 meses</figcaption>
      <div className="h-28" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 12 }}>
            <YAxis hide domain={["dataMin", "dataMax"]} />
            <XAxis dataKey="month" tickFormatter={short} {...axisProps} interval={0} />
            <ReferenceLine y={0} stroke="var(--chart-grid)" />
            <Tooltip content={<ChartTooltip formatLabel={formatMonth} />} cursor={{ stroke: "var(--input)" }} />
            <Area type="monotone" dataKey="value" name="Acumulado" stroke="var(--general)" strokeWidth={2} fill="var(--general)" fillOpacity={0.12} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
