"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, OptionSelect, Segmented, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { useIsDesktop } from "@/hooks/use-media";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { weddingPaymentSchema } from "@/lib/schemas/wedding";
import type { Tables } from "@/lib/supabase/database.types";
import { isAlive } from "./totals";
import type { WeddingData } from "./use-wedding";

export function PaymentForm({
  data, payment, itemId, onClose,
}: { data: WeddingData; payment?: Tables<"wedding_payments">; itemId?: string; onClose: () => void }) {
  const table = useTable("wedding_payments");
  const desktop = useIsDesktop();
  const today = useMemo(() => todayStr(), []);
  const initialItem = payment?.item_id ?? itemId;
  const [item, setItem] = useState(initialItem);
  const [concept, setConcept] = useState(payment?.concept ?? "");
  const [amount, setAmount] = useState<number | null>(payment?.amount ?? null);
  const [due, setDue] = useState(payment?.due_date ?? today);
  const [paid, setPaid] = useState(payment?.paid_date ?? "");
  const [isPaid, setIsPaid] = useState(Boolean(payment?.paid_date));
  const [remind, setRemind] = useState<number | null>(payment?.remind_days ?? 7);
  const [visibility, setVisibility] = useState(
    payment?.visibility ?? data.items.find((i) => i.id === initialItem)?.visibility ?? "shared",
  );
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  const options = Object.fromEntries(
    data.items
      .filter((i) => isAlive(i) || i.id === initialItem)
      .map((i) => [i.id, i.vendor ? `${i.name}, ${i.vendor}` : i.name]),
  );

  const submit = () => {
    const result = weddingPaymentSchema.safeParse({
      visibility,
      item_id: item,
      concept,
      amount,
      due_date: due,
      paid_date: isPaid ? paid || today : null,
      remind_days: remind ?? 7,
    });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    if (payment) table.update(payment.id, result.data);
    else table.create(result.data);
    toast.success(payment ? "Pago guardado" : "Pago añadido");
    onClose();
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={payment ? "Editar pago" : "Añadir pago"}
      submitLabel={payment ? "Guardar pago" : "Añadir pago"}
      onSubmit={submit}
      deleteTarget="este pago"
      onDelete={
        payment
          ? () => {
              table.remove(payment.id);
              toast.success("Pago eliminado");
              onClose();
            }
          : undefined
      }
    >
      <Field label="Proveedor" error={errors.item_id?.[0]}>
        {(a) => <OptionSelect {...a} value={item} onChange={setItem} options={options} placeholder="Elige proveedor" />}
      </Field>
      <Field label="Concepto" error={errors.concept?.[0]}>
        {(a) => <Input {...a} value={concept} onChange={(e) => setConcept(e.target.value)} autoFocus={desktop && !payment} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Importe" error={errors.amount?.[0]}>
          {(a) => <NumberInput {...a} value={amount} onChange={setAmount} />}
        </Field>
        <Field label="Vence el" error={errors.due_date?.[0]}>
          {(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}
        </Field>
        <Field label="Avisar antes" error={errors.remind_days?.[0]}>
          {(a) => <NumberInput {...a} suffix="días" value={remind} onChange={setRemind} />}
        </Field>
        {isPaid ? (
          <Field label="Pagado el" error={errors.paid_date?.[0]}>
            {(a) => <Input {...a} type="date" value={paid || today} onChange={(e) => setPaid(e.target.value)} />}
          </Field>
        ) : null}
      </div>
      <Segmented
        label="Estado del pago"
        value={isPaid ? "paid" : "pending"}
        onChange={(x) => setIsPaid(x === "paid")}
        options={[{ value: "pending", label: "Pendiente" }, { value: "paid", label: "Pagado" }]}
      />
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={payment?.created_by} />
    </FormDrawer>
  );
}
