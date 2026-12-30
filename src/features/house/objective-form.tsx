"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, OptionSelect } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { useTable } from "@/lib/data/use-table";
import { houseProjectSchema } from "@/lib/schemas/house";
import type { Tables } from "@/lib/supabase/database.types";
import { REGIONS } from "@/lib/templates/regions";

const REGION_OPTIONS = Object.fromEntries(REGIONS.map((r) => [r.id, r.name]));

type NumericKey =
  | "price" | "down_payment_pct" | "vat_pct" | "ajd_pct" | "notary" | "registry" | "agency" | "appraisal"
  | "furnishing" | "contingency";

export function ObjectiveForm({ project, onClose }: { project: Tables<"house_projects">; onClose: () => void }) {
  const { update } = useTable("house_projects");
  const [name, setName] = useState(project.name);
  const [date, setDate] = useState(project.target_date);
  const [region, setRegion] = useState(project.region);
  const [values, setValues] = useState<Record<NumericKey, number | null>>(() => ({
    price: project.price,
    down_payment_pct: project.down_payment_pct,
    vat_pct: project.vat_pct,
    ajd_pct: project.ajd_pct,
    notary: project.notary,
    registry: project.registry,
    agency: project.agency,
    appraisal: project.appraisal,
    furnishing: project.furnishing,
    contingency: project.contingency,
  }));
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});
  const taxName = REGIONS.find((r) => r.id === region)?.taxName ?? "IVA";

  const amount = (key: NumericKey, label: string, suffix = "€") => (
    <Field label={label} error={errors[key]?.[0]}>
      {(a) => <NumberInput {...a} suffix={suffix} value={values[key]} onChange={(n) => setValues((v) => ({ ...v, [key]: n }))} />}
    </Field>
  );

  const submit = () => {
    const result = houseProjectSchema.safeParse({ ...values, name, target_date: date, region });
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    update(project.id, result.data);
    onClose();
    toast.success("Objetivo actualizado");
  };

  return (
    <FormDrawer open onOpenChange={(o) => !o && onClose()} title="Editar objetivo" submitLabel="Guardar objetivo" onSubmit={submit}>
      <Field label="Nombre" error={errors.name?.[0]}>
        {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Entrega de llaves" error={errors.target_date?.[0]}>
          {(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        {amount("price", "Precio sin impuestos")}
      </div>
      <Field label="Comunidad autónoma" error={errors.region?.[0]} hint="Al cambiarla se proponen sus tipos. Confírmalos con la oficina tributaria.">
        {(a) => (
          <OptionSelect
            {...a}
            value={region}
            options={REGION_OPTIONS}
            onChange={(id) => {
              setRegion(id);
              const r = REGIONS.find((x) => x.id === id);
              if (r) setValues((v) => ({ ...v, ajd_pct: r.ajdPct, vat_pct: r.vatPct }));
            }}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {amount("down_payment_pct", "Entrada", "%")}
        {amount("vat_pct", `Tipo de ${taxName}`, "%")}
        {amount("ajd_pct", "Tipo de AJD", "%")}
        {amount("notary", "Notaría")}
        {amount("registry", "Registro")}
        {amount("agency", "Gestoría")}
        {amount("appraisal", "Tasación")}
        {amount("furnishing", "Muebles")}
        {amount("contingency", "Imprevistos")}
      </div>
    </FormDrawer>
  );
}
