"use client";

import { Plus, Repeat } from "lucide-react";
import { useMemo, useState } from "react";
import { Money, PersonalMark, Stat } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { occurrences, yearlyCost } from "@/lib/calc/finance";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, formatDate, todayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { FREQUENCY_LABELS } from "@/lib/labels";
import { capitalize, inScope, type Scope } from "./helpers";
import { RecurringChart } from "./recurring-chart";
import { RecurringForm } from "./recurring-form";

const YEAR = 2027;

export function RecurringTab({ scope }: { scope: Scope }) {
  const { rows, update } = useTable("recurring");
  const [editing, setEditing] = useState<Row<"recurring"> | "new" | null>(null);
  const today = useMemo(() => todayStr(), []);
  const list = useMemo(() => inScope(rows, scope).sort((a, b) => a.name.localeCompare(b.name, "es")), [rows, scope]);

  const upcoming = useMemo(() => {
    const map = new Map<string, Row<"recurring">[]>();
    const items = list
      .flatMap((r) => occurrences(r, today, addDaysStr(today, 60)).map((date) => ({ r, date })))
      .sort((a, b) => a.date.localeCompare(b.date));
    for (const { r, date } of items) map.set(date, [...(map.get(date) ?? []), r]);
    return [...map];
  }, [list, today]);

  const expenses = list.filter((r) => r.kind === "expense");
  const annual = expenses.reduce((n, r) => n + yearlyCost(r, YEAR), 0);
  const subscriptions = expenses.filter((r) => r.is_subscription).reduce((n, r) => n + yearlyCost(r, YEAR), 0);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="outline" onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Añadir recurrente
        </Button>
      </div>
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={Repeat}
            title="Sin movimientos recurrentes"
            description="Alquiler, nómina, suscripciones: apúntalos una vez y verás lo que viene."
            action={<Button onClick={() => setEditing("new")}>Añadir recurrente</Button>}
          />
        </Card>
      ) : (
        <>
          <Card className="grid grid-cols-2 gap-4 px-4 sm:px-5">
            <Stat label={`Gastos fijos en ${YEAR}`} value={formatMoney(annual)} />
            <Stat label={`Suscripciones en ${YEAR}`} value={formatMoney(subscriptions)} />
          </Card>
          <Card className="gap-0 py-0 sm:py-0">
            <ul className="divide-y">
              {list.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 sm:px-5">
                  <button type="button" onClick={() => setEditing(r)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left">
                    <span className={`min-w-0 flex-1 ${r.active ? "" : "text-muted-foreground"}`}>
                      <span className="flex items-center gap-1.5">
                        <span className="truncate">{r.name}</span>
                        <PersonalMark visibility={r.visibility} />
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {FREQUENCY_LABELS[r.frequency]}
                        {r.is_subscription ? ", suscripción" : ""}
                        {r.active ? "" : ", en pausa"}
                      </span>
                    </span>
                    <Money value={r.kind === "income" ? r.amount : -r.amount} signed={r.kind === "income"} />
                  </button>
                  <Switch checked={r.active} onCheckedChange={(active) => update(r.id, { active })} aria-label={`${r.name}: activo`} />
                </li>
              ))}
            </ul>
          </Card>
          <Card className="gap-1 px-4 sm:px-5">
            <h3 className="font-semibold">Próximos 60 días</h3>
            {upcoming.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">No hay cargos previstos.</p>
            ) : (
              <ul className="divide-y">
                {upcoming.map(([date, items]) => (
                  <li key={date} className="py-2 text-sm">
                    <p className="font-medium">{capitalize(formatDate(date, "long"))}</p>
                    {items.map((r) => (
                      <p key={r.id} className="flex justify-between gap-3 py-0.5">
                        <span className="truncate text-muted-foreground">{r.name}</span>
                        <Money value={r.kind === "income" ? r.amount : -r.amount} signed={r.kind === "income"} />
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <RecurringChart list={list} year={YEAR} />
        </>
      )}
      {editing ? (
        <RecurringForm
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? undefined : editing}
          defaultVisibility={scope === "shared" ? "shared" : "personal"}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
