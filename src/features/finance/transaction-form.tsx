"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { NumberInput, OptionSelect, PersonSelect, Segmented, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsDesktop } from "@/hooks/use-media";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { MONEY_KIND_LABELS, SPLIT_LABELS } from "@/lib/labels";
import { transactionSchema } from "@/lib/schemas/finance";
import type { Enums } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { z } from "zod";
import { CategoryIcon } from "./category-icons";

export type TransactionDefaults = Partial<
  Pick<Row<"transactions">, "kind" | "visibility" | "category_id" | "date" | "amount" | "description">
>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Row<"transactions">;
  defaults?: TransactionDefaults;
}

export function TransactionForm(props: Props) {
  return props.open ? <Body key={props.transaction?.id ?? "new"} {...props} /> : null;
}

type SplitChoice = "household" | Enums<"split_mode">;

/** La regla global fija 16 px en táctil con !important; sólo un estilo en línea la supera. */
const bigText = (el: HTMLInputElement | null) => el?.style.setProperty("font-size", "2rem", "important");

function Body({ open, onOpenChange, transaction: tx, defaults }: Props) {
  const { userId } = useSession();
  const desktop = useIsDesktop();
  const { rows: allTx, create, update, remove } = useTable("transactions");
  const { rows: categories } = useTable("categories");

  const [amount, setAmount] = useState<number | null>(tx?.amount ?? defaults?.amount ?? null);
  const [kind, setKind] = useState<Enums<"money_kind">>(tx?.kind ?? defaults?.kind ?? "expense");
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? defaults?.category_id ?? null);
  const [description, setDescription] = useState(tx?.description ?? defaults?.description ?? "");
  const [date, setDate] = useState(() => tx?.date ?? defaults?.date ?? todayStr());
  const [visibility, setVisibility] = useState<Enums<"visibility">>(tx?.visibility ?? defaults?.visibility ?? "personal");
  const [paidBy, setPaidBy] = useState<string | null>(tx ? tx.paid_by : userId);
  const [split, setSplit] = useState<SplitChoice>(tx?.split ?? "household");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const chips = useMemo(() => {
    const uses = new Map<string, number>();
    for (const t of allTx) if (t.category_id) uses.set(t.category_id, (uses.get(t.category_id) ?? 0) + 1);
    return categories
      .filter((c) => c.kind === kind)
      .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name, "es"));
  }, [allTx, categories, kind]);

  const save = (another: boolean) => {
    const shared = visibility === "shared";
    const category = categories.find((c) => c.id === categoryId);
    const result = transactionSchema.safeParse({
      visibility,
      kind,
      amount: amount ?? undefined,
      date,
      description: description.trim() || category?.name || MONEY_KIND_LABELS[kind],
      notes: tx?.notes ?? null,
      category_id: categoryId,
      paid_by: shared ? paidBy : (tx?.created_by ?? userId),
      split: shared && kind === "expense" && split !== "household" ? split : null,
    });
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    if (tx) update(tx.id, result.data);
    else create(result.data);
    toast.success(tx ? "Cambios guardados" : `${MONEY_KIND_LABELS[kind]} añadido`);
    if (another) {
      setAmount(null);
      setDescription("");
      setErrors({});
    } else onOpenChange(false);
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={tx ? "Editar movimiento" : "Añadir movimiento"}
      submitLabel={tx ? "Guardar cambios" : `Añadir ${kind === "expense" ? "gasto" : "ingreso"}`}
      onSubmit={() => save(false)}
      onDelete={
        tx
          ? () => {
              remove(tx.id);
              toast.success("Movimiento eliminado");
              onOpenChange(false);
            }
          : undefined
      }
      deleteTarget="este movimiento"
    >
      <Field label="Importe" error={errors.amount?.[0]}>
        {(a) => (
          <NumberInput
            {...a}
            ref={bigText}
            value={amount}
            onChange={setAmount}
            autoFocus={desktop}
            placeholder="0,00"
            className="h-16 font-semibold pointer-coarse:h-16"
          />
        )}
      </Field>
      <Segmented
        label="Tipo"
        value={kind}
        onChange={(v) => {
          setKind(v);
          setCategoryId(null);
        }}
        options={[
          { value: "expense", label: "Gasto" },
          { value: "income", label: "Ingreso" },
        ]}
      />
      <div role="group" aria-label="Categoría" className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto p-0.5">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === categoryId}
            onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm pointer-coarse:h-11",
              c.id === categoryId ? "border-primary bg-primary/12 font-medium" : "border-input",
            )}
          >
            <CategoryIcon category={c} />
            {c.name}
          </button>
        ))}
      </div>
      <Field label="Descripción (opcional)" error={errors.description?.[0]}>
        {(a) => <Input {...a} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />}
      </Field>
      <Field label="Fecha" error={errors.date?.[0]}>
        {(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
      </Field>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={tx?.created_by} />
      {visibility === "shared" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={kind === "expense" ? "Quién lo pagó" : "Quién lo cobró"} error={errors.paid_by?.[0]}>
            {(a) => <PersonSelect {...a} value={paidBy} onChange={setPaidBy} bothLabel="Cuenta común" />}
          </Field>
          {kind === "expense" ? (
            <Field label="Reparto">
              {(a) => (
                <OptionSelect<SplitChoice>
                  {...a}
                  value={split}
                  onChange={setSplit}
                  options={{ household: "Reparto del hogar", ...SPLIT_LABELS }}
                />
              )}
            </Field>
          ) : null}
        </div>
      ) : null}
      {tx ? null : (
        <Button type="button" variant="secondary" className="w-full" onClick={() => save(true)}>
          Guardar y añadir otro
        </Button>
      )}
    </FormDrawer>
  );
}
