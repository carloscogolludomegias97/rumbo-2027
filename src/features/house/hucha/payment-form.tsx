"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIsDesktop } from "@/hooks/use-media";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { housePaymentSchema } from "@/lib/schemas/house";
import type { Tables } from "@/lib/supabase/database.types";
import { FileField } from "../file-field";
import { useAttachment } from "../use-attachment";
import { deleteFile } from "../files";

export function PaymentForm({ item, onClose }: { item: Tables<"house_payments"> | null; onClose: () => void }) {
  const { create, update, remove } = useTable("house_payments");
  const { household } = useSession();
  const desktop = useIsDesktop();
  const [concept, setConcept] = useState(item?.concept ?? "");
  const [amount, setAmount] = useState<number | null>(item?.amount ?? null);
  const [due, setDue] = useState(item?.due_date ?? "");
  const [paid, setPaid] = useState(item?.paid_date ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [visibility, setVisibility] = useState(item?.visibility ?? "shared");
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});
  const attachment = useAttachment(item?.receipt_path ?? null, household.id, false);

  const submit = async () => {
    const result = housePaymentSchema.safeParse({
      visibility, concept, amount, due_date: due, paid_date: paid || null, notes: notes.trim() || null,
    });
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    await attachment.save((receipt_path) => {
      if (item) update(item.id, { ...result.data, receipt_path });
      else create({ ...result.data, receipt_path });
      onClose();
      toast.success(item ? "Cambios guardados" : "Pago añadido");
    });
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={item ? "Editar pago" : "Nuevo pago a la promotora"}
      submitLabel={attachment.uploading ? "Subiendo archivo" : item ? "Guardar cambios" : "Añadir pago"}
      onSubmit={() => void submit()}
      deleteTarget="este pago y su justificante"
      onDelete={item ? () => {
        remove(item.id);
        void deleteFile(item.receipt_path);
        onClose();
        toast.success("Pago eliminado");
      } : undefined}
    >
      <Field label="Concepto" error={errors.concept?.[0]}>
        {(a) => <Input {...a} autoFocus={desktop} value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Reserva" />}
      </Field>
      <Field label="Importe con IVA incluido" error={errors.amount?.[0]}>
        {(a) => <NumberInput {...a} value={amount} onChange={setAmount} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Vencimiento" error={errors.due_date?.[0]}>
          {(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}
        </Field>
        <Field label="Pagado el" error={errors.paid_date?.[0]} hint="Vacío si está pendiente.">
          {(a) => <Input {...a} type="date" value={paid} onChange={(e) => setPaid(e.target.value)} />}
        </Field>
      </div>
      <FileField label="Justificante" {...attachment.field} />
      <Field label="Notas" error={errors.notes?.[0]}>
        {(a) => <Textarea {...a} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={item?.created_by} />
    </FormDrawer>
  );
}
