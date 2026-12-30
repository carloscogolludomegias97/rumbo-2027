"use client";

import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useTable } from "@/lib/data/use-table";
import { ItemDetail } from "./item-detail";
import { ItemForm } from "./item-form";
import type { Modal } from "./modal";
import { PaymentForm } from "./payment-form";
import { PlanForm } from "./plan-form";
import type { WeddingData } from "./use-wedding";

export function WeddingDialogs({
  data, modal, setModal,
}: { data: WeddingData; modal: Modal; setModal: (m: Modal) => void }) {
  const { update } = useTable("wedding_items");
  const close = () => setModal(null);
  const find = (id: string) => data.items.find((i) => i.id === id);

  if (!modal) return null;
  switch (modal.type) {
    case "item-new":
      return <ItemForm key="new" data={data} category={modal.category} setModal={setModal} />;
    case "item-edit": {
      const item = find(modal.id);
      return item ? <ItemForm key={item.id} data={data} item={item} setModal={setModal} /> : null;
    }
    case "detail": {
      const item = find(modal.id);
      return item ? <ItemDetail key={item.id} item={item} data={data} setModal={setModal} /> : null;
    }
    case "payment": {
      const payment = data.payments.find((p) => p.id === modal.paymentId);
      return <PaymentForm key={modal.paymentId ?? "new"} data={data} payment={payment} itemId={modal.itemId} onClose={close} />;
    }
    case "plan": {
      const item = find(modal.itemId);
      return item ? <PlanForm key={item.id} item={item} data={data} onClose={close} /> : null;
    }
    case "discard": {
      const others = data.items.filter((i) => modal.ids.includes(i.id));
      return (
        <AlertDialog open onOpenChange={(o) => !o && close()}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Descartar las otras opciones?</AlertDialogTitle>
              <AlertDialogDescription>
                Has contratado {modal.keep}. En la misma categoría quedan estas opciones, que dejarían de contar en el
                presupuesto:
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="list-disc pl-5 text-sm">
              {others.map((i) => <li key={i.id}>{i.name}{i.vendor ? `, ${i.vendor}` : ""}</li>)}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel>Mantenerlas</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  for (const i of others) update(i.id, { status: "discarded" });
                  toast.success("Opciones descartadas");
                }}
              >
                Descartar las otras opciones
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      );
    }
  }
}
