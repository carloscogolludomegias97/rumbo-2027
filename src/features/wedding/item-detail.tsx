"use client";

import { Globe, Mail, Phone, Plus } from "lucide-react";
import { Money, Stat } from "@/components/shared/display";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, relativeDay } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { WEDDING_CATEGORIES } from "@/lib/templates/wedding-tasks";
import { Difference, ItemStatus } from "./item-meta";
import type { Modal } from "./modal";
import { itemPaid, paidPercent, safeWebUrl } from "./totals";
import type { WeddingData } from "./use-wedding";

const LINK = "inline-flex min-h-9 items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline pointer-coarse:min-h-11";

export function ItemDetail({
  item, data, setModal,
}: { item: Tables<"wedding_items">; data: WeddingData; setModal: (m: Modal) => void }) {
  const payments = data.payments.filter((p) => p.item_id === item.id).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const web = safeWebUrl(item.website);
  const phone = item.contact_phone?.replace(/[^+\d]/g, "");
  const category = WEDDING_CATEGORIES.find((c) => c.id === item.category)?.label ?? item.category;

  return (
    <Dialog open onOpenChange={(o) => !o && setModal(null)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item.name}</DialogTitle>
          <DialogDescription>{item.vendor ? `${category}, ${item.vendor}` : category}</DialogDescription>
        </DialogHeader>

        <ItemStatus status={item.status} />
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Previsto" value={<Money value={item.budgeted} decimals={0} />} />
          <Stat label="Contratado" value={<Money value={item.contracted} decimals={0} />} />
          <Stat
            label="Pagado"
            value={<Money value={itemPaid(item.id, data.payments)} decimals={0} />}
            note={formatPercent(paidPercent(item, data.payments), 0)}
          />
        </div>
        <Difference budgeted={item.budgeted} contracted={item.contracted} />

        {item.contact_email || phone || web ? (
          <div className="flex flex-wrap gap-x-4">
            {item.contact_email ? (
              <a className={LINK} href={`mailto:${encodeURI(item.contact_email)}`}>
                <Mail className="size-4" aria-hidden /> {item.contact_email}
              </a>
            ) : null}
            {phone ? (
              <a className={LINK} href={`tel:${phone}`}>
                <Phone className="size-4" aria-hidden /> {item.contact_phone}
              </a>
            ) : null}
            {web ? (
              <a className={LINK} href={web} target="_blank" rel="noopener noreferrer">
                <Globe className="size-4" aria-hidden /> Abrir web
              </a>
            ) : null}
          </div>
        ) : null}
        {item.notes ? <p className="text-sm whitespace-pre-wrap">{item.notes}</p> : null}

        <section>
          <h3 className="text-sm font-semibold">Pagos</h3>
          {payments.length ? (
            <ul className="divide-y">
              {payments.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm"
                    onClick={() => setModal({ type: "payment", paymentId: p.id })}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{p.concept}</span>
                      <span className="nums text-xs text-muted-foreground">
                        {p.paid_date ? `Pagado el ${formatDate(p.paid_date)}` : `${formatDate(p.due_date)}, ${relativeDay(p.due_date).toLowerCase()}`}
                      </span>
                    </span>
                    <Money value={p.amount} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Todavía no hay pagos anotados.</p>
          )}
        </section>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setModal({ type: "payment", itemId: item.id })}>
            <Plus aria-hidden /> Añadir pago
          </Button>
          {item.contracted > 0 && payments.length === 0 ? (
            <Button variant="secondary" onClick={() => setModal({ type: "plan", itemId: item.id })}>
              Crear plan de pagos
            </Button>
          ) : null}
          <Button className="ml-auto" onClick={() => setModal({ type: "item-edit", id: item.id })}>
            Editar proveedor
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
