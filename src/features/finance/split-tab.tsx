"use client";

import { Check, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Segmented } from "@/components/shared/controls";
import { Money } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inMonth, splitSummary } from "@/lib/calc/finance";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { formatDate, formatMonth, todayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { settlementSchema } from "@/lib/schemas/finance";
import { SplitSettings } from "./split-settings";

export function SplitTab({ month, period, onPeriod }: { month: string; period: "all" | "month"; onPeriod: (p: "all" | "month") => void }) {
  const { members, partner, household, nameOf } = useSession();
  const { rows: tx } = useTable("transactions");
  const { rows: settlements, create, remove } = useTable("settlements");
  const [showAll, setShowAll] = useState(false);

  if (!partner)
    return (
      <Card>
        <EmptyState
          icon={Users}
          title="Aún no compartes hogar"
          description="Invita a tu pareja para repartir los gastos comunes y saldar cuentas."
          action={
            <Button asChild>
              <Link href="/ajustes">Invitar desde Ajustes</Link>
            </Button>
          }
        />
      </Card>
    );

  // En la vista de un mes no se restan los pagos: su fecha no dice qué mes saldan.
  const summary = splitSummary(
    period === "all" ? tx : inMonth(tx, month),
    period === "all" ? settlements : [],
    members,
    household.split_mode,
  );
  const transfer = period === "all" ? summary.transfer : null;
  const history = [...settlements].sort((a, b) => b.date.localeCompare(a.date));

  const settle = () => {
    if (!transfer) return;
    const result = settlementSchema.safeParse({
      visibility: "shared",
      from_user: transfer.from,
      to_user: transfer.to,
      amount: transfer.amount,
      date: todayStr(),
      note: null,
    });
    if (!result.success) return void toast.error(result.error.issues[0].message);
    create(result.data);
    haptic();
    toast.success("Cuentas saldadas");
  };
  const phrase = (from: string, to: string, amount: number) =>
    nameOf(from) === "Tú"
      ? `Debes ${formatMoney(amount)} a ${nameOf(to)}`
      : `${nameOf(from)} ${nameOf(to) === "Tú" ? "te debe" : `debe a ${nameOf(to)}`} ${formatMoney(amount)}`;

  return (
    <div className="space-y-4">
      <Segmented
        label="Periodo"
        className="max-w-sm"
        value={period}
        onChange={onPeriod}
        options={[
          { value: "all", label: "Todo el tiempo" },
          { value: "month", label: "Por mes" },
        ]}
      />
      <Card className="gap-3 px-4 sm:px-5">
        <p className="text-sm text-muted-foreground">
          Gasto compartido {period === "month" ? `en ${formatMonth(month)}` : "desde el principio"}:{" "}
          <Money value={summary.sharedTotal} className="font-semibold text-foreground" />
        </p>
        <div className="overflow-x-auto">
          <table className="nums w-full text-xs sm:text-sm">
            <thead className="text-muted-foreground">
              <tr className="text-right">
                <th className="py-1 text-left font-medium">Persona</th>
                <th className="py-1 pl-2 font-medium">Ha pagado</th>
                <th className="py-1 pl-2 font-medium">Le toca</th>
                <th className="py-1 pl-2 font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {summary.perMember.map((m) => (
                <tr key={m.id} className="border-t text-right">
                  <td className="max-w-24 truncate py-2 text-left">{nameOf(m.id)}</td>
                  <td className="py-2 pl-2"><Money value={m.paid} /></td>
                  <td className="py-2 pl-2"><Money value={m.owes} /></td>
                  <td className="py-2 pl-2 font-semibold"><Money value={m.balance} signed /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {period === "month" ? (
          <p className="text-sm text-muted-foreground">Los pagos entre vosotros se descuentan en «Todo el tiempo».</p>
        ) : transfer ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <p className="nums font-medium">{phrase(transfer.from, transfer.to, transfer.amount)}</p>
            <Button onClick={settle}>Marcar como saldado</Button>
          </div>
        ) : (
          <p className="flex items-center gap-2 border-t pt-3 text-sm text-success">
            <Check className="size-4" aria-hidden /> Estáis en paz
          </p>
        )}
      </Card>

      <SplitSettings />

      {history.length > 0 ? (
        <Card className="gap-1 px-4 sm:px-5">
          <h3 className="font-semibold">Pagos entre vosotros</h3>
          <ul className="divide-y">
            {history.slice(0, showAll ? undefined : 5).map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{nameOf(s.from_user)} a {nameOf(s.to_user)}</span>
                  <span className="nums text-xs text-muted-foreground">{formatDate(s.date)}</span>
                </span>
                <Money value={s.amount} />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    remove(s.id);
                    toast.success("Pago anulado", { action: { label: "Deshacer", onClick: () => create({ ...s }) } });
                  }}
                >
                  Anular
                </Button>
              </li>
            ))}
          </ul>
          {history.length > 5 && !showAll ? (
            <Button variant="link" onClick={() => setShowAll(true)}>Ver todos</Button>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
