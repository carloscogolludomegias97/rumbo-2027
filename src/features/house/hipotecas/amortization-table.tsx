"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import type { Evaluated } from "./offers";

const money = (n: number) => formatMoney(n, { decimals: 0 });

export function AmortizationTable({ item, picker }: { item: Evaluated; picker: ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Card className="gap-3 px-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Cuadro de amortización: {item.offer.bank}</h2>
        {picker}
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="nums w-full text-right text-xs sm:text-sm">
          <thead className="sticky top-0 bg-popover backdrop-blur-xl">
            <tr>
              <th className="py-2 text-left font-medium">Año</th>
              <th className="py-2 pl-2 font-medium">Cuotas</th>
              <th className="py-2 pl-2 font-medium">Intereses</th>
              <th className="py-2 pl-2 font-medium">Capital</th>
              <th className="py-2 pl-2 font-medium">Pendiente</th>
            </tr>
          </thead>
          <tbody>
            {item.result.years.map((y) => {
              const expanded = open === y.year;
              return (
                <Fragment key={y.year}>
                  <tr className="border-t">
                    <td className="text-left">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`Ver los meses del año ${y.year}`}
                        onClick={() => setOpen(expanded ? null : y.year)}
                        className="flex h-9 items-center gap-1 pr-2 font-medium pointer-coarse:h-11"
                      >
                        {expanded ? <ChevronDown className="size-3.5" aria-hidden /> : <ChevronRight className="size-3.5" aria-hidden />}
                        {y.year}
                      </button>
                    </td>
                    <td className="pl-2">{money(y.payment)}</td>
                    <td className="pl-2">{money(y.interest)}</td>
                    <td className="pl-2">{money(y.principal)}</td>
                    <td className="pl-2">{money(y.balance)}</td>
                  </tr>
                  {expanded
                    ? item.result.schedule.slice((y.year - 1) * 12, y.year * 12).map((m) => (
                        <tr key={m.month} className="bg-muted text-muted-foreground">
                          <td className="py-1 pl-5 text-left">Mes {((m.month - 1) % 12) + 1}</td>
                          <td className="pl-2">{money(m.payment)}</td>
                          <td className="pl-2">{money(m.interest)}</td>
                          <td className="pl-2">{money(m.principal)}</td>
                          <td className="pl-2">{money(m.balance)}</td>
                        </tr>
                      ))
                    : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
