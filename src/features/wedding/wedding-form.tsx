"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { useIsDesktop } from "@/hooks/use-media";
import { useTable } from "@/lib/data/use-table";
import { weddingSchema } from "@/lib/schemas/wedding";
import type { Tables } from "@/lib/supabase/database.types";

export function WeddingForm({
  wedding, onClose, onSaved,
}: { wedding: Tables<"weddings">; onClose: () => void; onSaved: (date: string) => void }) {
  const { update } = useTable("weddings");
  const desktop = useIsDesktop();
  const [date, setDate] = useState(wedding.date);
  const [venue, setVenue] = useState(wedding.venue ?? "");
  const [guests, setGuests] = useState<number | null>(wedding.guests);
  const [budget, setBudget] = useState<number | null>(wedding.budget_total);
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  const submit = () => {
    const result = weddingSchema.safeParse({ date, venue: venue.trim() || null, guests, budget_total: budget });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    update(wedding.id, result.data);
    toast.success("Boda actualizada");
    onClose();
    onSaved(result.data.date);
  };

  return (
    <FormDrawer open onOpenChange={(o) => !o && onClose()} title="Editar boda" submitLabel="Guardar boda" onSubmit={submit}>
      <Field label="Fecha" error={errors.date?.[0]}>
        {(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} autoFocus={desktop} />}
      </Field>
      <Field label="Lugar" error={errors.venue?.[0]}>
        {(a) => <Input {...a} value={venue} onChange={(e) => setVenue(e.target.value)} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Invitados" error={errors.guests?.[0]}>
          {(a) => <NumberInput {...a} suffix="" value={guests} onChange={setGuests} />}
        </Field>
        <Field label="Presupuesto total" error={errors.budget_total?.[0]}>
          {(a) => <NumberInput {...a} value={budget} onChange={setBudget} />}
        </Field>
      </div>
    </FormDrawer>
  );
}
