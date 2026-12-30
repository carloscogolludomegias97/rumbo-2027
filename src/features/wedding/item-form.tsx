"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, OptionSelect, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIsDesktop } from "@/hooks/use-media";
import { useTable } from "@/lib/data/use-table";
import { WEDDING_STATUS_LABELS, type WeddingStatus } from "@/lib/labels";
import { weddingItemSchema } from "@/lib/schemas/wedding";
import type { Tables } from "@/lib/supabase/database.types";
import { WEDDING_CATEGORIES } from "@/lib/templates/wedding-tasks";
import type { Modal } from "./modal";
import { safeWebUrl } from "./totals";
import type { WeddingData } from "./use-wedding";

const CATEGORY_OPTIONS: Record<string, string> = Object.fromEntries(WEDDING_CATEGORIES.map((c) => [c.id, c.label]));

export function ItemForm({
  data, item, category: initialCategory, setModal,
}: { data: WeddingData; item?: Tables<"wedding_items">; category?: string; setModal: (m: Modal) => void }) {
  const table = useTable("wedding_items");
  const desktop = useIsDesktop();
  const [v, setV] = useState({
    visibility: item?.visibility ?? ("shared" as const),
    category: item?.category ?? initialCategory ?? WEDDING_CATEGORIES[0].id,
    name: item?.name ?? "",
    vendor: item?.vendor ?? "",
    contact_email: item?.contact_email ?? "",
    contact_phone: item?.contact_phone ?? "",
    website: item?.website ?? "",
    status: (item?.status ?? "idea") as WeddingStatus,
    budgeted: item ? item.budgeted : (null as number | null),
    contracted: item ? item.contracted : (null as number | null),
    notes: item?.notes ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});
  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((prev) => ({ ...prev, [key]: value }));

  const submit = () => {
    const website = v.website.trim();
    const result = weddingItemSchema.safeParse({
      ...v,
      vendor: v.vendor.trim() || null,
      contact_email: v.contact_email.trim() || null,
      contact_phone: v.contact_phone.trim() || null,
      website: website || null,
      budgeted: v.budgeted ?? 0,
      contracted: v.contracted ?? 0,
      notes: v.notes.trim() || null,
    });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    if (website && !safeWebUrl(website)) return setErrors({ website: ["La web debe empezar por http:// o https://"] });

    let id = item?.id;
    if (item) table.update(item.id, result.data);
    else id = table.create(result.data).id;
    toast.success(item ? "Proveedor guardado" : "Proveedor añadido");

    const justBooked = result.data.status === "booked" && item?.status !== "booked";
    const others = justBooked
      ? data.items.filter(
          (i) => i.id !== id && i.category === result.data.category && i.status !== "booked" && i.status !== "discarded",
        )
      : [];
    setModal(others.length ? { type: "discard", ids: others.map((i) => i.id), keep: result.data.name } : null);
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && setModal(null)}
      title={item ? "Editar proveedor" : "Añadir proveedor"}
      submitLabel={item ? "Guardar proveedor" : "Añadir proveedor"}
      onSubmit={submit}
      deleteTarget="este proveedor y sus pagos"
      onDelete={
        item
          ? () => {
              table.remove(item.id);
              toast.success("Proveedor eliminado");
              setModal(null);
            }
          : undefined
      }
    >
      <Field label="Nombre" error={errors.name?.[0]}>
        {(a) => <Input {...a} value={v.name} onChange={(e) => set("name", e.target.value)} autoFocus={desktop && !item} />}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Categoría" error={errors.category?.[0]}>
          {(a) => <OptionSelect {...a} value={v.category} onChange={(x) => set("category", x)} options={CATEGORY_OPTIONS} />}
        </Field>
        <Field label="Estado" error={errors.status?.[0]}>
          {(a) => <OptionSelect {...a} value={v.status} onChange={(x) => set("status", x)} options={WEDDING_STATUS_LABELS} />}
        </Field>
        <Field label="Presupuestado" error={errors.budgeted?.[0]}>
          {(a) => <NumberInput {...a} value={v.budgeted} onChange={(x) => set("budgeted", x)} />}
        </Field>
        <Field label="Contratado" error={errors.contracted?.[0]} hint="Déjalo vacío hasta firmar.">
          {(a) => <NumberInput {...a} value={v.contracted} onChange={(x) => set("contracted", x)} />}
        </Field>
        <Field label="Proveedor" error={errors.vendor?.[0]}>
          {(a) => <Input {...a} value={v.vendor} onChange={(e) => set("vendor", e.target.value)} />}
        </Field>
        <Field label="Teléfono" error={errors.contact_phone?.[0]}>
          {(a) => <Input {...a} type="tel" value={v.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} />}
        </Field>
        <Field label="Correo" error={errors.contact_email?.[0]}>
          {(a) => <Input {...a} type="email" value={v.contact_email} onChange={(e) => set("contact_email", e.target.value)} />}
        </Field>
        <Field label="Web" error={errors.website?.[0]}>
          {(a) => <Input {...a} type="url" placeholder="https://" value={v.website} onChange={(e) => set("website", e.target.value)} />}
        </Field>
      </div>
      <Field label="Notas" error={errors.notes?.[0]}>
        {(a) => <Textarea {...a} value={v.notes} onChange={(e) => set("notes", e.target.value)} />}
      </Field>
      <VisibilityToggle value={v.visibility} onChange={(x) => set("visibility", x)} ownerId={item?.created_by} />
    </FormDrawer>
  );
}
