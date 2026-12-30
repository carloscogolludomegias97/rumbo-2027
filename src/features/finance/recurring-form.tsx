"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, OptionSelect, PersonSelect, Segmented, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { FREQUENCY_LABELS } from "@/lib/labels";
import { recurringSchema } from "@/lib/schemas/finance";
import type { Enums } from "@/lib/supabase/database.types";

export function RecurringForm({
  item, defaultVisibility, onClose,
}: { item?: Row<"recurring">; defaultVisibility: Enums<"visibility">; onClose: () => void }) {
  const { userId } = useSession();
  const { create, update, remove } = useTable("recurring");
  const { rows: categories } = useTable("categories");
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState<number | null>(item?.amount ?? null);
  const [kind, setKind] = useState<Enums<"money_kind">>(item?.kind ?? "expense");
  const [categoryId, setCategoryId] = useState(item?.category_id ?? "none");
  const [frequency, setFrequency] = useState<Enums<"frequency">>(item?.frequency ?? "monthly");
  const [start, setStart] = useState(() => item?.start_date ?? todayStr());
  const [end, setEnd] = useState(item?.end_date ?? "");
  const [subscription, setSubscription] = useState(item?.is_subscription ?? false);
  const [auto, setAuto] = useState(item?.auto_create ?? true);
  const [visibility, setVisibility] = useState(item?.visibility ?? defaultVisibility);
  const [paidBy, setPaidBy] = useState<string | null>(item ? item.paid_by : userId);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const submit = () => {
    const result = recurringSchema.safeParse({
      visibility,
      name,
      kind,
      amount: amount ?? undefined,
      category_id: categoryId === "none" ? null : categoryId,
      paid_by: visibility === "shared" ? paidBy : (item?.created_by ?? userId),
      frequency,
      start_date: start,
      end_date: end || null,
      is_subscription: subscription,
      auto_create: auto,
      active: item?.active ?? true,
    });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    if (item) update(item.id, result.data);
    else create(result.data);
    toast.success(item ? "Recurrente guardado" : "Recurrente añadido");
    onClose();
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => (o ? undefined : onClose())}
      title={item ? "Editar recurrente" : "Añadir recurrente"}
      submitLabel={item ? "Guardar cambios" : "Añadir recurrente"}
      onSubmit={submit}
      deleteTarget="este recurrente"
      onDelete={
        item
          ? () => {
              remove(item.id);
              toast.success("Recurrente eliminado");
              onClose();
            }
          : undefined
      }
    >
      <Field label="Nombre" error={errors.name?.[0]}>
        {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}
      </Field>
      <Field label="Importe" error={errors.amount?.[0]}>
        {(a) => <NumberInput {...a} value={amount} onChange={setAmount} />}
      </Field>
      <Segmented
        label="Tipo"
        value={kind}
        onChange={(v) => {
          setKind(v);
          setCategoryId("none");
        }}
        options={[
          { value: "expense", label: "Gasto" },
          { value: "income", label: "Ingreso" },
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Categoría">
          {(a) => (
            <OptionSelect
              {...a}
              value={categoryId}
              onChange={setCategoryId}
              options={{ none: "Sin categoría", ...Object.fromEntries(categories.filter((c) => c.kind === kind).map((c) => [c.id, c.name])) }}
            />
          )}
        </Field>
        <Field label="Frecuencia">
          {(a) => <OptionSelect {...a} value={frequency} onChange={setFrequency} options={FREQUENCY_LABELS} />}
        </Field>
        <Field label="Primer cargo" error={errors.start_date?.[0]}>
          {(a) => <Input {...a} type="date" value={start} onChange={(e) => setStart(e.target.value)} />}
        </Field>
        <Field label="Termina (opcional)" error={errors.end_date?.[0]}>
          {(a) => <Input {...a} type="date" value={end} onChange={(e) => setEnd(e.target.value)} />}
        </Field>
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Es una suscripción
        <Switch checked={subscription} onCheckedChange={setSubscription} />
      </label>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Crear el movimiento automáticamente
        <Switch checked={auto} onCheckedChange={setAuto} />
      </label>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={item?.created_by} />
      {visibility === "shared" ? (
        <Field label={kind === "expense" ? "Quién lo paga" : "Quién lo cobra"}>
          {(a) => <PersonSelect {...a} value={paidBy} onChange={setPaidBy} bothLabel="Cuenta común" />}
        </Field>
      ) : null}
    </FormDrawer>
  );
}
