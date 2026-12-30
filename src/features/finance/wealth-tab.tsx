"use client";

import { Landmark, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, ChartCard, ChartTooltip, formatAxis } from "@/components/shared/chart";
import { NumberInput } from "@/components/shared/controls";
import { Money, PersonalMark, Stat } from "@/components/shared/display";
import { Field } from "@/components/shared/form-drawer";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inMonth, projectNetWorth, totals } from "@/lib/calc/finance";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { formatMonth, todayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { ASSET_KIND_LABELS, type AssetKind } from "@/lib/labels";
import { AssetForm } from "./asset-form";
import { inScope, shortMonth, type Scope } from "./helpers";

const END = "2028-12";

export function WealthTab({ scope }: { scope: Scope }) {
  const { rows: assets } = useTable("assets");
  const { rows: tx } = useTable("transactions");
  const [editing, setEditing] = useState<Row<"assets"> | "new" | null>(null);
  const [override, setOverride] = useState<number | null | undefined>(undefined);
  const current = useMemo(() => todayStr().slice(0, 7), []);

  const list = inScope(assets, scope).sort((a, b) => b.balance - a.balance);
  const total = list.reduce((n, a) => n + Math.round(a.balance * 100), 0) / 100;

  const average = useMemo(() => {
    const scoped = inScope(tx, scope);
    const months = [...new Set(scoped.map((t) => t.date.slice(0, 7)))].filter((m) => m < current).sort().slice(-3);
    const net = months.reduce((n, m) => n + totals(inMonth(scoped, m)).net, 0);
    return months.length ? Math.round((net / months.length) * 100) / 100 : 0;
  }, [tx, scope, current]);

  const saving = override === undefined ? average : override;
  const [y, m] = current.split("-").map(Number);
  const [endY, endM] = END.split("-").map(Number);
  const projection = projectNetWorth(total, saving ?? 0, current, Math.max(0, (endY - y) * 12 + endM - m));
  const label = (month: string) => `${shortMonth(month)} ${month.slice(2, 4)}`;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="outline" onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Añadir activo o deuda
        </Button>
      </div>
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={Landmark}
            title="Sin patrimonio apuntado"
            description="Añade tus cuentas, ahorros y deudas para ver dónde estáis y hacia dónde vais."
            action={<Button onClick={() => setEditing("new")}>Añadir activo o deuda</Button>}
          />
        </Card>
      ) : (
        <>
          <Card className="gap-0 py-0 sm:py-0">
            <div className="border-b px-4 py-4 sm:px-5">
              <Stat label="Patrimonio neto" value={formatMoney(total)} />
            </div>
            <ul className="divide-y">
              {list.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => setEditing(a)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-accent sm:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate">{a.name}</span>
                        <PersonalMark visibility={a.visibility} />
                      </span>
                      <span className="text-xs text-muted-foreground">{ASSET_KIND_LABELS[a.kind as AssetKind] ?? a.kind}</span>
                    </span>
                    <Money value={a.balance} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="gap-2 px-4 sm:px-5">
            <Field
              label="Ahorro mensual previsto"
              className="max-w-xs"
              hint={`Media de los últimos 3 meses completos con datos: ${formatMoney(average)}`}
            >
              {(a) => <NumberInput {...a} value={saving} onChange={setOverride} />}
            </Field>
            <p className="text-sm">
              Estimación para {formatMonth(END)}:{" "}
              <Money value={projection[projection.length - 1].value} className="font-semibold" />
            </p>
          </Card>
          <ChartCard
            title="Proyección del patrimonio (estimación)"
            description="Saldo de hoy más el ahorro mensual previsto, sin intereses ni imprevistos"
            table={{ head: ["Mes", "Estimado"], rows: projection.map((p) => [label(p.month), p.value]) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={projection}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="month" {...axisProps} tickFormatter={label} minTickGap={24} />
                <YAxis {...axisProps} width={48} tickFormatter={formatAxis} />
                <Tooltip content={<ChartTooltip formatLabel={formatMonth} />} />
                <Line dataKey="value" name="Estimado" stroke="var(--chart-1)" strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </>
      )}
      {editing ? (
        <AssetForm
          key={editing === "new" ? "new" : editing.id}
          asset={editing === "new" ? undefined : editing}
          defaultVisibility={scope === "shared" ? "shared" : "personal"}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
