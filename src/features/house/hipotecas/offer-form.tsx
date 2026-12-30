"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, Segmented, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useIsDesktop } from "@/hooks/use-media";
import { useTable } from "@/lib/data/use-table";
import { MORTGAGE_TYPE_LABELS } from "@/lib/labels";
import { mortgageOfferSchema } from "@/lib/schemas/house";
import { BonusEditor, type BonusDraft } from "./bonus-editor";
import { parseBonuses, type Offer } from "./offers";

type NumKey = "principal" | "term_years" | "fixed_rate" | "fixed_years" | "spread" | "euribor" | "opening_fee_pct" | "upfront_costs";

export function OfferForm({ item, principal, onClose }: { item: Offer | null; principal: number; onClose: () => void }) {
  const { create, update, remove } = useTable("mortgage_offers");
  const desktop = useIsDesktop();
  const [bank, setBank] = useState(item?.bank ?? "");
  const [type, setType] = useState(item?.type ?? "fixed");
  const [values, setValues] = useState<Record<NumKey, number | null>>(() => ({
    principal: item?.principal ?? principal,
    term_years: item?.term_years ?? 30,
    fixed_rate: item ? item.fixed_rate : null,
    fixed_years: item ? item.fixed_years : null,
    spread: item ? item.spread : null,
    euribor: item?.euribor ?? 2.2,
    opening_fee_pct: item?.opening_fee_pct ?? 0,
    upfront_costs: item?.upfront_costs ?? 0,
  }));
  const [bonuses, setBonuses] = useState<BonusDraft[]>(() =>
    parseBonuses(item?.bonuses).map((b) => ({ ...b, key: crypto.randomUUID() })),
  );
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [favorite, setFavorite] = useState(item?.is_favorite ?? false);
  const [visibility, setVisibility] = useState(item?.visibility ?? "shared");
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  const num = (key: NumKey, label: string, suffix = "%", hint?: string) => (
    <Field label={label} error={errors[key]?.[0]} hint={hint}>
      {(a) => (
        <NumberInput {...a} suffix={suffix} className={suffix.length > 1 ? "pr-14" : undefined} value={values[key]} onChange={(n) => setValues((v) => ({ ...v, [key]: n }))} />
      )}
    </Field>
  );

  const submit = () => {
    // Los campos ocultos de cada tipo no se guardan.
    const fixedYears = type === "fixed" ? 0 : type === "variable" ? (values.fixed_years ?? 0) : values.fixed_years;
    const result = mortgageOfferSchema.safeParse({
      ...values,
      bank,
      type,
      fixed_rate: type === "variable" && !fixedYears ? 0 : values.fixed_rate,
      fixed_years: fixedYears,
      spread: type === "fixed" ? 0 : values.spread,
      euribor: values.euribor ?? (type === "fixed" ? 2.2 : null),
      bonuses: bonuses.map(({ name, reduction, annualCost, enabled }) => ({ name, reduction, annualCost, enabled })),
      is_favorite: favorite,
      notes: notes.trim() || null,
      visibility,
    });
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    if (type === "mixed" && !result.data.fixed_years) {
      setErrors({ fixed_years: ["Indica cuántos años dura el tramo fijo"] });
      return;
    }
    if (item) update(item.id, result.data);
    else create(result.data);
    onClose();
    toast.success(item ? "Cambios guardados" : "Oferta añadida");
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={item ? "Editar oferta" : "Nueva oferta de hipoteca"}
      submitLabel={item ? "Guardar cambios" : "Añadir oferta"}
      onSubmit={submit}
      deleteTarget="esta oferta"
      onDelete={item ? () => { remove(item.id); onClose(); toast.success("Oferta eliminada"); } : undefined}
    >
      <Field label="Banco" error={errors.bank?.[0]}>
        {(a) => <Input {...a} autoFocus={desktop} value={bank} onChange={(e) => setBank(e.target.value)} />}
      </Field>
      <Segmented
        label="Tipo de hipoteca"
        value={type}
        onChange={setType}
        options={(["fixed", "mixed", "variable"] as const).map((value) => ({ value, label: MORTGAGE_TYPE_LABELS[value] }))}
      />
      <div className="grid grid-cols-2 gap-3">
        {num("principal", "Capital", "€")}
        {num("term_years", "Plazo", "años")}
        {type === "fixed" ? num("fixed_rate", "Tipo fijo (TIN)") : null}
        {type === "mixed" ? (
          <>
            {num("fixed_rate", "Tipo del tramo fijo")}
            {num("fixed_years", "Duración del tramo fijo", "años")}
          </>
        ) : null}
        {type === "variable" ? (
          <>
            {num("fixed_years", "Años iniciales a tipo fijo", "años", "Opcional.")}
            {num("fixed_rate", "Tipo de esos años")}
          </>
        ) : null}
        {type !== "fixed" ? (
          <>
            {num("spread", "Diferencial")}
            {num("euribor", "Euríbor")}
          </>
        ) : null}
        {num("opening_fee_pct", "Comisión de apertura")}
        {num("upfront_costs", "Gastos iniciales", "€")}
      </div>
      <p className="text-xs text-muted-foreground">Los tipos se indican sin bonificar.</p>
      <BonusEditor value={bonuses} onChange={setBonuses} error={errors.bonuses ? "Revisa el nombre, la rebaja y el coste de cada producto" : undefined} />
      <Field label="Notas" error={errors.notes?.[0]}>
        {(a) => <Textarea {...a} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <Switch checked={favorite} onCheckedChange={setFavorite} /> Oferta favorita
      </label>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={item?.created_by} />
    </FormDrawer>
  );
}
