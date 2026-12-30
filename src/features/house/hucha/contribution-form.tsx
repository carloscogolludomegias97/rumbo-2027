"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, PersonSelect, Segmented, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { useIsDesktop } from "@/hooks/use-media";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { contributionSchema } from "@/lib/schemas/house";
import type { Tables } from "@/lib/supabase/database.types";

export function ContributionForm({ item, onClose }: { item: Tables<"house_contributions"> | null; onClose: () => void }) {
  const { create, update, remove } = useTable("house_contributions");
  const { userId } = useSession();
  const desktop = useIsDesktop();
  const [kind, setKind] = useState<"in" | "out">(item && item.amount < 0 ? "out" : "in");
  const [amount, setAmount] = useState<number | null>(item ? Math.abs(item.amount) : null);
  const [date, setDate] = useState(() => item?.date ?? todayStr());
  const [who, setWho] = useState<string | null>(item ? item.contributed_by : userId);
  const [note, setNote] = useState(item?.note ?? "");
  const [visibility, setVisibility] = useState(item?.visibility ?? "shared");
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  const submit = () => {
    const signed = amount === null ? null : kind === "out" ? -Math.abs(amount) : Math.abs(amount);
    const result = contributionSchema.safeParse({ visibility, contributed_by: who, amount: signed, date, note: note.trim() || null });
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    if (item) update(item.id, result.data);
    else create(result.data);
    onClose();
    toast.success(item ? "Cambios guardados" : kind === "out" ? "Retirada apuntada" : "Aportación añadida");
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={item ? "Editar aportación" : "Nueva aportación"}
      submitLabel={item ? "Guardar cambios" : kind === "out" ? "Apuntar retirada" : "Añadir aportación"}
      onSubmit={submit}
      deleteTarget="esta aportación"
      onDelete={item ? () => { remove(item.id); onClose(); toast.success("Aportación eliminada"); } : undefined}
    >
      <Segmented
        label="Tipo de movimiento"
        value={kind}
        onChange={setKind}
        options={[{ value: "in", label: "Aportación" }, { value: "out", label: "Retirada" }]}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Importe" error={errors.amount?.[0]}>
          {(a) => <NumberInput {...a} autoFocus={desktop} value={amount} onChange={setAmount} />}
        </Field>
        <Field label="Fecha" error={errors.date?.[0]}>
          {(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
      </div>
      <Field label="Quién" error={errors.contributed_by?.[0]}>
        {(a) => <PersonSelect {...a} value={who} onChange={setWho} bothLabel="Conjunta" />}
      </Field>
      <Field label="Nota" error={errors.note?.[0]}>
        {(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={item?.created_by} />
    </FormDrawer>
  );
}
