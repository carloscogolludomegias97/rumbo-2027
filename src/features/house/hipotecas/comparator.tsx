"use client";

import { AlertTriangle, ArrowDownToLine, Check, X } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { useSession } from "@/lib/data/session";
import { formatMoney, formatPercent } from "@/lib/format";
import type { Evaluated } from "./offers";

const REFERENCE = 35;

interface Metric {
  label: string;
  /** Valor por el que se marca el más bajo; sin él no se marca. */
  value?: (e: Evaluated) => number;
  render: (e: Evaluated) => ReactNode;
}

const METRICS: Metric[] = [
  { label: "Primera cuota", value: (e) => e.result.firstPayment, render: (e) => formatMoney(e.result.firstPayment) },
  {
    label: "Cuota posterior",
    value: (e) => e.result.laterPayment ?? e.result.firstPayment,
    render: (e) => (e.result.laterPayment === null ? "No cambia" : formatMoney(e.result.laterPayment)),
  },
  {
    label: "TIN",
    value: (e) => e.result.tin,
    render: (e) =>
      e.result.laterTin === null
        ? formatPercent(e.result.tin, 2)
        : `${formatPercent(e.result.tin, 2)}, después ${formatPercent(e.result.laterTin, 2)}`,
  },
  { label: "TAE", value: (e) => e.result.tae, render: (e) => formatPercent(e.result.tae, 2) },
  { label: "Intereses totales", value: (e) => e.result.totalInterest, render: (e) => formatMoney(e.result.totalInterest) },
  { label: "Coste de productos vinculados", value: (e) => e.result.totalBonusCost, render: (e) => formatMoney(e.result.totalBonusCost) },
  { label: "Coste total", value: (e) => e.result.totalCost, render: (e) => formatMoney(e.result.totalCost) },
  {
    label: "Efecto de las bonificaciones",
    render: (e) => {
      if (!e.bonuses.some((b) => b.enabled)) return <span className="text-muted-foreground">Sin productos activos</span>;
      const pays = e.netSaving > 0;
      return (
        <span className="inline-block">
          <span className="block">Cuota {formatMoney(e.monthlySaving)} más baja al mes</span>
          <span className={pays ? "inline-flex items-center gap-1 text-success" : "inline-flex items-center gap-1 text-warning"}>
            {pays ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
            {pays ? `Compensa: ahorras ${formatMoney(e.netSaving)}` : `No compensa: cuesta ${formatMoney(-e.netSaving)} más`}
          </span>
        </span>
      );
    },
  },
];

export function Comparator({ items }: { items: Evaluated[] }) {
  const { members, nameOf } = useSession();
  const earning = members.filter((m) => m.monthlyIncome > 0);
  const income = earning.reduce((n, m) => n + m.monthlyIncome, 0);
  const metrics: Metric[] = income > 0
    ? [...METRICS, {
        label: "Cuota sobre ingresos",
        render: (e) => {
          const ratio = (Math.max(e.result.firstPayment, e.result.laterPayment ?? 0) / income) * 100;
          return ratio > REFERENCE ? (
            <span className="inline-flex items-center gap-1 text-warning">
              <AlertTriangle className="size-3.5" aria-hidden />
              {formatPercent(ratio)}, supera el {REFERENCE} %
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-success">
              <Check className="size-3.5" aria-hidden />
              {formatPercent(ratio)}, dentro del {REFERENCE} %
            </span>
          );
        },
      }]
    : METRICS;

  const isLowest = (m: Metric, e: Evaluated) => {
    if (!m.value || items.length < 2) return false;
    const values = items.map((i) => Math.round((m.value as (x: Evaluated) => number)(i) * 100));
    const min = Math.min(...values);
    return Math.round(m.value(e) * 100) === min && values.some((v) => v !== min);
  };
  const cell = (m: Metric, e: Evaluated) => (
    <>
      <span className={isLowest(m, e) ? "font-semibold" : undefined}>{m.render(e)}</span>
      {isLowest(m, e) ? (
        <span className="mt-0.5 flex items-center justify-end gap-1 text-xs text-success">
          <ArrowDownToLine className="size-3" aria-hidden />La más baja
        </span>
      ) : null}
    </>
  );

  return (
    <Card className="gap-3 px-4 sm:px-5">
      <div>
        <h2 className="font-semibold">Comparador</h2>
        {income > 0 ? (
          <p className="text-xs text-muted-foreground">
            La referencia habitual es no superar el {REFERENCE} % de los ingresos netos
            {earning.length < members.length ? ` (solo constan los de ${earning.map((m) => nameOf(m.id)).join(" y ")})` : ""}.
          </p>
        ) : null}
      </div>
      <div className="hidden overflow-x-auto md:block">
        <table className="nums w-full text-sm">
          <thead>
            <tr>
              <th className="py-2 text-left font-medium"><span className="sr-only">Concepto</span></th>
              {items.map((e) => (
                <th key={e.offer.id} className="py-2 pl-4 text-right font-semibold">
                  <span className="mr-1.5 inline-block size-2.5 rounded-[3px]" style={{ background: e.color }} aria-hidden />
                  {e.offer.bank}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.label} className="border-t align-top">
                <th scope="row" className="py-2 text-left font-normal text-muted-foreground">{m.label}</th>
                {items.map((e) => <td key={e.offer.id} className="py-2 pl-4 text-right">{cell(m, e)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="nums divide-y text-sm md:hidden">
        {metrics.map((m) => (
          <div key={m.label} className="py-2">
            <dt className="text-muted-foreground">{m.label}</dt>
            {items.map((e) => (
              <dd key={e.offer.id} className="mt-1 flex items-start justify-between gap-3">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: e.color }} aria-hidden />
                  <span className="truncate">{e.offer.bank}</span>
                </span>
                <span className="max-w-[65%] text-right">{cell(m, e)}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </Card>
  );
}
