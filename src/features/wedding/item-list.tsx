"use client";

import { Plus } from "lucide-react";
import { Fragment } from "react";
import { Money } from "@/components/shared/display";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatMoney, formatPercent } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import type { CategoryGroup } from "./categories";
import { Difference, ItemStatus } from "./item-meta";
import { isAlive, itemPaid, paidPercent, type PaymentLike } from "./totals";

interface Props {
  groups: CategoryGroup[];
  payments: PaymentLike[];
  onOpen: (id: string) => void;
  onAdd: (category: string) => void;
}

export function ItemList(props: Props) {
  return (
    <Card className="gap-0 overflow-hidden py-0 sm:py-0">
      <Table {...props} />
      <List {...props} />
    </Card>
  );
}

function GroupHeading({ group, onAdd }: { group: CategoryGroup; onAdd: (category: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <h3 className="font-semibold">{group.label}</h3>
      <span className="nums text-sm text-muted-foreground">{formatMoney(group.totals.committed)}</span>
      <Button variant="ghost" size="icon" className="ml-auto" aria-label={`Añadir proveedor en ${group.label}`} onClick={() => onAdd(group.id)}>
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

function Name({ item, onOpen }: { item: Tables<"wedding_items">; onOpen: Props["onOpen"] }) {
  return (
    <button type="button" className="min-h-9 text-left pointer-coarse:min-h-11" onClick={() => onOpen(item.id)}>
      <span className={cn("block font-medium break-words", !isAlive(item) && "text-muted-foreground line-through")}>{item.name}</span>
      {item.vendor ? <span className="block text-xs text-muted-foreground">{item.vendor}</span> : null}
    </button>
  );
}

function Table({ groups, payments, onOpen, onAdd }: Props) {
  return (
    <table className="hidden w-full text-left text-sm lg:table">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th className="px-5 py-3 font-medium">Proveedor</th>
          <th className="px-2 py-3 font-medium">Estado</th>
          <th className="px-2 py-3 text-right font-medium">Presupuestado</th>
          <th className="px-2 py-3 text-right font-medium">Contratado</th>
          <th className="py-3 pr-5 pl-2 text-right font-medium">Pagado</th>
        </tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <Fragment key={g.id}>
            <tr className="border-t bg-muted">
              <th colSpan={5} className="py-1 pr-3 pl-5 font-normal"><GroupHeading group={g} onAdd={onAdd} /></th>
            </tr>
            {g.items.map((i) => (
              <tr key={i.id} className="border-t align-top">
                <td className="px-5 py-2"><Name item={i} onOpen={onOpen} /></td>
                <td className="px-2 py-3"><ItemStatus status={i.status} /></td>
                <td className="px-2 py-3 text-right"><Money value={i.budgeted} /></td>
                <td className="px-2 py-3 text-right">
                  <Money value={i.contracted} />
                  <span className="flex justify-end"><Difference budgeted={i.budgeted} contracted={i.contracted} /></span>
                </td>
                <td className="py-3 pr-5 pl-2 text-right">
                  <Money value={itemPaid(i.id, payments)} />
                  <span className="nums block text-xs text-muted-foreground">{formatPercent(paidPercent(i, payments), 0)}</span>
                </td>
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

function List({ groups, payments, onOpen, onAdd }: Props) {
  return (
    <div className="divide-y lg:hidden">
      {groups.map((g) => (
        <section key={g.id}>
          <div className="bg-muted py-1 pr-2 pl-4"><GroupHeading group={g} onAdd={onAdd} /></div>
          <ul className="divide-y">
            {g.items.map((i) => (
              <li key={i.id} className="space-y-1 px-4 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><Name item={i} onOpen={onOpen} /></div>
                  <ItemStatus status={i.status} />
                </div>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <Cell label="Previsto" value={formatMoney(i.budgeted, { decimals: 0 })} />
                  <Cell label="Contratado" value={formatMoney(i.contracted, { decimals: 0 })} />
                  <Cell
                    label={`Pagado ${formatPercent(paidPercent(i, payments), 0)}`}
                    value={formatMoney(itemPaid(i.id, payments), { decimals: 0 })}
                  />
                </dl>
                <Difference budgeted={i.budgeted} contracted={i.contracted} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="nums truncate">{value}</dd>
    </div>
  );
}
