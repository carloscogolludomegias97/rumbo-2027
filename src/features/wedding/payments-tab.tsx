"use client";

import { AnimatePresence } from "framer-motion";
import { Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Money, Stat } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, todayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import type { Tables } from "@/lib/supabase/database.types";
import type { Modal } from "./modal";
import { OutflowChart } from "./outflow-chart";
import { PaymentRow } from "./payment-row";
import { isAlive } from "./totals";
import type { WeddingData } from "./use-wedding";
import { WeddingDialogs } from "./wedding-dialogs";

export function PaymentsTab({ data }: { data: WeddingData }) {
  const { update } = useTable("wedding_payments");
  const [modal, setModal] = useState<Modal>(null);
  const today = useMemo(() => todayStr(), []);
  const { items, payments, totals, upcomingPayments, wedding } = data;

  const byId = new Map(items.map((i) => [i.id, i]));
  const soon = addDaysStr(today, 30);
  const paid = payments.filter((p) => p.paid_date).sort((a, b) => (b.paid_date ?? "").localeCompare(a.paid_date ?? ""));
  const groups = [
    { title: "Vencidos", list: upcomingPayments.filter((p) => p.due_date < today) },
    { title: "Próximos 30 días", list: upcomingPayments.filter((p) => p.due_date >= today && p.due_date <= soon) },
    { title: "Más adelante", list: upcomingPayments.filter((p) => p.due_date > soon) },
    { title: "Pagados", list: paid },
  ].filter((g) => g.list.length);
  const scheduled = upcomingPayments.reduce((s, p) => s + Math.round(p.amount * 100), 0) / 100;
  const unplanned = items.filter((i) => isAlive(i) && i.contracted > 0 && !payments.some((p) => p.item_id === i.id));
  const visible = [...paid, ...upcomingPayments];

  const toggle = (p: Tables<"wedding_payments">) => {
    const wasPaid = p.paid_date;
    update(p.id, { paid_date: wasPaid ? null : today });
    if (!wasPaid) haptic();
    toast.success(wasPaid ? "Pago marcado como pendiente" : "Pago marcado como hecho", {
      action: { label: "Deshacer", onClick: () => update(p.id, { paid_date: wasPaid }) },
    });
  };

  return (
    <div className="space-y-4">
      {!items.some(isAlive) && !visible.length ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title="Primero, un proveedor"
            description="Cada pago pertenece a un proveedor. Añadidlos en Presupuesto."
            action={<Button asChild><Link href="/boda?vista=presupuesto">Ir a Presupuesto</Link></Button>}
          />
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid grid-cols-2 gap-x-8 gap-y-2">
                <Stat label="Pendiente de pago" value={formatMoney(totals.pending)} />
                <Stat label="Con fecha prevista" value={formatMoney(scheduled)} />
              </div>
              <Button onClick={() => setModal({ type: "payment" })}>
                <Plus aria-hidden /> Añadir pago
              </Button>
            </CardContent>
          </Card>

          {unplanned.length ? (
            <Card className="gap-1">
              <CardContent>
                <h2 className="font-semibold">Contratados sin plan de pagos</h2>
                <ul className="divide-y">
                  {unplanned.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="min-w-0 text-sm">
                        <span className="block font-medium break-words">{i.name}</span>
                        <Money value={i.contracted} className="text-muted-foreground" />
                      </span>
                      <Button variant="secondary" size="sm" onClick={() => setModal({ type: "plan", itemId: i.id })}>
                        Crear plan de pagos
                      </Button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {groups.length ? (
            <Card className="gap-0 overflow-hidden py-0 sm:py-0">
              {groups.map((g) => (
                <section key={g.title} className="border-t first:border-t-0">
                  <h2 className="flex justify-between gap-3 bg-muted px-4 py-2 text-sm font-semibold">
                    <span className={g.title === "Vencidos" ? "text-destructive" : undefined}>{g.title}</span>
                    <Money value={g.list.reduce((s, p) => s + p.amount, 0)} className="font-normal text-muted-foreground" />
                  </h2>
                  <ul className="divide-y">
                    <AnimatePresence initial={false}>
                      {g.list.map((p) => {
                        const item = byId.get(p.item_id);
                        return item ? (
                          <PaymentRow
                            key={p.id}
                            payment={p}
                            item={item}
                            payments={payments}
                            today={today}
                            onToggle={() => toggle(p)}
                            onOpen={() => setModal({ type: "payment", paymentId: p.id })}
                          />
                        ) : null;
                      })}
                    </AnimatePresence>
                  </ul>
                </section>
              ))}
            </Card>
          ) : (
            <Card>
              <EmptyState icon={Wallet} title="Sin pagos anotados" description="Anota señales y plazos para no perder ningún vencimiento." />
            </Card>
          )}
          {wedding ? <OutflowChart payments={visible} today={today} weddingDate={wedding.date} /> : null}
        </>
      )}
      <WeddingDialogs data={data} modal={modal} setModal={setModal} />
    </div>
  );
}
