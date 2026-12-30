"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { NumberInput } from "@/components/shared/controls";
import { FormDrawer } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { weddingPaymentSchema } from "@/lib/schemas/wedding";
import type { Tables } from "@/lib/supabase/database.types";
import { paymentPlan, planGap } from "./totals";
import type { WeddingData } from "./use-wedding";

interface Line {
  key: number;
  concept: string;
  amount: number | null;
  due_date: string;
}

export function PlanForm({ item, data, onClose }: { item: Tables<"wedding_items">; data: WeddingData; onClose: () => void }) {
  const { createMany } = useTable("wedding_payments");
  const [lines, setLines] = useState<Line[]>(() =>
    paymentPlan(item.contracted, data.wedding?.date ?? todayStr(), todayStr()).map((l, key) => ({ ...l, key })),
  );
  const [error, setError] = useState<string>();
  const gap = planGap(item.contracted, lines.map((l) => l.amount));
  const edit = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = () => {
    if (gap !== 0) return setError("Los importes deben sumar exactamente lo contratado.");
    const parsed = lines.map((l) =>
      weddingPaymentSchema.safeParse({
        visibility: item.visibility,
        item_id: item.id,
        concept: l.concept,
        amount: l.amount,
        due_date: l.due_date,
        paid_date: null,
        remind_days: 7,
      }),
    );
    const failed = parsed.findIndex((r) => !r.success);
    if (failed >= 0) return setError(`Pago ${failed + 1}: ${parsed[failed].error?.issues[0]?.message}`);
    createMany(parsed.flatMap((r) => (r.success ? [r.data] : [])));
    toast.success("Plan de pagos creado");
    onClose();
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title="Crear plan de pagos"
      description={`${item.name}: ${formatMoney(item.contracted)} contratados. Ajusta la propuesta antes de guardar.`}
      submitLabel="Guardar plan"
      onSubmit={submit}
    >
      <ul className="divide-y">
        {lines.map((l, i) => (
          <li key={l.key} className="space-y-2 py-3 first:pt-0">
            <div className="flex gap-2">
              <Input aria-label={`Concepto del pago ${i + 1}`} value={l.concept} onChange={(e) => edit(l.key, { concept: e.target.value })} />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Quitar el pago ${i + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberInput aria-label={`Importe del pago ${i + 1}`} value={l.amount} onChange={(amount) => edit(l.key, { amount })} />
              <Input type="date" aria-label={`Vencimiento del pago ${i + 1}`} value={l.due_date} onChange={(e) => edit(l.key, { due_date: e.target.value })} />
            </div>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() =>
          setLines((ls) => [
            ...ls,
            { key: Math.max(...ls.map((l) => l.key)) + 1, concept: "Otro pago", amount: gap > 0 ? gap : null, due_date: ls[ls.length - 1].due_date },
          ])
        }
      >
        <Plus aria-hidden /> Añadir otro pago
      </Button>
      <p className={gap === 0 ? "nums text-sm text-muted-foreground" : "nums text-sm text-destructive"} role="status">
        {gap === 0 ? "Los pagos cuadran con lo contratado." : gap > 0 ? `Faltan ${formatMoney(gap)} por repartir.` : `Sobran ${formatMoney(-gap)}.`}
      </p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </FormDrawer>
  );
}
