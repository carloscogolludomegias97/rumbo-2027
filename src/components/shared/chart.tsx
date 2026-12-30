"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Color de categoría por hueco fijo (categories.color_slot). */
export const chartColor = (slot: number) => `var(--chart-${((slot - 1) % 8) + 1})`;

/** Props comunes de ejes de Recharts. */
export const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: "var(--muted-foreground)", fontSize: 12 },
} as const;

/** Eje de euros compacto: 1,2 mil / 15 mil. */
const compact = new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 1 });
export const formatAxis = (n: number) => compact.format(n);

/**
 * Tarjeta de gráfica con título, leyenda y tabla de datos equivalente
 * (accesible y comprobable) en un desplegable.
 */
export function ChartCard({
  title, description, legend, table, children, className, height = 260,
}: {
  title: string;
  description?: ReactNode;
  legend?: { label: string; color: string }[];
  table?: { head: string[]; rows: (string | number)[][] };
  children: ReactNode;
  className?: string;
  height?: number;
}) {
  return (
    <Card className={cn("gap-3 px-4 sm:px-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="font-semibold">{title}</h3>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {legend && legend.length > 1 ? (
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {legend.map((l) => (
              <li key={l.label} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px]" style={{ background: l.color }} aria-hidden />
                {l.label}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div style={{ height }} className="-ml-1 min-w-0">
        {children}
      </div>
      {table ? (
        <details className="text-sm">
          <summary className="w-fit cursor-pointer text-xs text-muted-foreground hover:text-foreground">Ver datos</summary>
          <div className="mt-2 max-h-72 overflow-auto">
            <table className="nums w-full text-left text-xs">
              <thead>
                <tr>{table.head.map((h, i) => <th key={h} className={cn("py-1 pr-3 font-medium", i > 0 && "text-right")}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r[0]} className="border-t">
                    {r.map((c, i) => (
                      <td key={i} className={cn("py-1 pr-3", i > 0 && "text-right")}>{typeof c === "number" ? formatMoney(c) : c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </Card>
  );
}

interface TipEntry {
  name?: string | number;
  value?: unknown;
  color?: string;
  dataKey?: unknown;
}

/** Úsalo como `content={<ChartTooltip formatLabel={…} />}` en <Tooltip>. */
export function ChartTooltip({
  active, payload, label, formatLabel,
}: { active?: boolean; payload?: TipEntry[]; label?: string | number; formatLabel?: (label: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg backdrop-blur-xl">
      {label !== undefined ? <p className="mb-1 font-medium">{formatLabel ? formatLabel(String(label)) : label}</p> : null}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded-full" style={{ background: p.color }} aria-hidden />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="nums ml-auto pl-3 font-medium">{formatMoney(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}
