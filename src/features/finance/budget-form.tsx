"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, OptionSelect, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { budgetSchema } from "@/lib/schemas/finance";
import type { Enums } from "@/lib/supabase/database.types";

export function BudgetForm({
  budget, defaultVisibility, onClose,
}: { budget?: Row<"budgets">; defaultVisibility: Enums<"visibility">; onClose: () => void }) {
  const { rows, create, update, remove } = useTable("budgets");
  const { rows: categories } = useTable("categories");
  const [categoryId, setCategoryId] = useState<string | undefined>(budget?.category_id);
  const [amount, setAmount] = useState<number | null>(budget?.monthly_amount ?? null);
  const [visibility, setVisibility] = useState(budget?.visibility ?? defaultVisibility);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const submit = () => {
    const result = budgetSchema.safeParse({ visibility, category_id: categoryId, monthly_amount: amount ?? undefined });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    if (rows.some((b) => b.id !== budget?.id && b.category_id === categoryId && b.visibility === visibility))
      return setErrors({ category_id: ["Ya hay un presupuesto para esta categoría"] });
    if (budget) update(budget.id, result.data);
    else create(result.data);
    toast.success(budget ? "Presupuesto guardado" : "Presupuesto añadido");
    onClose();
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => (o ? undefined : onClose())}
      title={budget ? "Editar presupuesto" : "Añadir presupuesto"}
      submitLabel={budget ? "Guardar cambios" : "Añadir presupuesto"}
      onSubmit={submit}
      deleteTarget="este presupuesto"
      onDelete={
        budget
          ? () => {
              remove(budget.id);
              toast.success("Presupuesto eliminado");
              onClose();
            }
          : undefined
      }
    >
      <Field label="Categoría" error={errors.category_id?.[0]}>
        {(a) => (
          <OptionSelect
            {...a}
            value={categoryId}
            onChange={setCategoryId}
            placeholder="Elige una categoría"
            options={Object.fromEntries(categories.filter((c) => c.kind === "expense").map((c) => [c.id, c.name]))}
          />
        )}
      </Field>
      <Field label="Tope mensual" error={errors.monthly_amount?.[0]}>
        {(a) => <NumberInput {...a} value={amount} onChange={setAmount} />}
      </Field>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={budget?.created_by} />
    </FormDrawer>
  );
}
