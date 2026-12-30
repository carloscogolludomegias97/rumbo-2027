"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { NumberInput, Segmented } from "@/components/shared/controls";
import { Field } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { shares } from "@/lib/calc/finance";
import { SESSION_KEY, useSession } from "@/lib/data/session";
import { formatMoney, formatPercent } from "@/lib/format";
import { SPLIT_LABELS } from "@/lib/labels";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Enums } from "@/lib/supabase/database.types";

const FAIL = "No se ha podido guardar. Este ajuste necesita conexión.";

/** Modo de reparto e ingresos: viven en tablas fuera de useTable. */
export function SplitSettings() {
  const { userId, me, members, household, nameOf } = useSession();
  const qc = useQueryClient();
  const [income, setIncome] = useState<number | null>(me.monthlyIncome);
  const fractions = shares(members, household.split_mode);

  const refresh = () => qc.invalidateQueries({ queryKey: SESSION_KEY });

  const setMode = async (split_mode: Enums<"split_mode">) => {
    const { error } = await getBrowserClient().from("households").update({ split_mode }).eq("id", household.id);
    if (error) return void toast.error(FAIL);
    await refresh();
    toast.success("Reparto guardado");
  };

  const saveIncome = async () => {
    if (income === null || income < 0 || income > 9_999_999_999) return void toast.error("Introduce un ingreso válido");
    const { error } = await getBrowserClient()
      .from("household_members")
      .update({ monthly_income: Math.round(income * 100) / 100 })
      .eq("user_id", userId);
    if (error) return void toast.error(FAIL);
    await refresh();
    toast.success("Ingreso guardado");
  };

  return (
    <Card className="gap-3 px-4 sm:px-5">
      <h3 className="font-semibold">Cómo repartís</h3>
      <Segmented
        label="Modo de reparto"
        value={household.split_mode}
        onChange={(v) => void setMode(v)}
        options={[
          { value: "equal", label: "A medias" },
          { value: "proportional", label: "Según ingresos" },
        ]}
      />
      <p className="text-sm text-muted-foreground">
        {SPLIT_LABELS[household.split_mode]}:{" "}
        {members.map((m) => `${nameOf(m.id)} ${formatPercent((fractions.get(m.id) ?? 0) * 100, 0)}`).join(", ")}
      </p>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void saveIncome();
        }}
      >
        <Field label="Tu ingreso mensual" className="min-w-0 flex-1">
          {(a) => <NumberInput {...a} value={income} onChange={setIncome} />}
        </Field>
        <Button type="submit" variant="secondary">Guardar ingreso</Button>
      </form>
      {members
        .filter((m) => m.id !== userId)
        .map((m) => (
          <p key={m.id} className="nums flex justify-between text-sm">
            <span className="text-muted-foreground">Ingreso mensual de {nameOf(m.id)}</span>
            {formatMoney(m.monthlyIncome)}
          </p>
        ))}
    </Card>
  );
}
