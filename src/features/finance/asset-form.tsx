"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { NumberInput, OptionSelect, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { ASSET_KIND_LABELS, type AssetKind } from "@/lib/labels";
import { assetSchema } from "@/lib/schemas/finance";
import type { Enums } from "@/lib/supabase/database.types";

export function AssetForm({
  asset, defaultVisibility, onClose,
}: { asset?: Row<"assets">; defaultVisibility: Enums<"visibility">; onClose: () => void }) {
  const { create, update, remove } = useTable("assets");
  const [name, setName] = useState(asset?.name ?? "");
  const [kind, setKind] = useState((asset?.kind as AssetKind | undefined) ?? "account");
  const [balance, setBalance] = useState<number | null>(
    asset ? (asset.kind === "debt" ? Math.abs(asset.balance) : asset.balance) : null,
  );
  const [visibility, setVisibility] = useState(asset?.visibility ?? defaultVisibility);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const submit = () => {
    const signed = balance === null ? undefined : kind === "debt" ? -Math.abs(balance) : balance;
    const result = assetSchema.safeParse({ visibility, name, kind, balance: signed });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    if (asset) update(asset.id, result.data);
    else create(result.data);
    toast.success(asset ? "Cambios guardados" : kind === "debt" ? "Deuda añadida" : "Activo añadido");
    onClose();
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => (o ? undefined : onClose())}
      title={asset ? "Editar saldo" : "Añadir activo o deuda"}
      submitLabel={asset ? "Guardar cambios" : "Añadir"}
      onSubmit={submit}
      deleteTarget="este elemento"
      onDelete={
        asset
          ? () => {
              remove(asset.id);
              toast.success("Eliminado");
              onClose();
            }
          : undefined
      }
    >
      <Field label="Nombre" error={errors.name?.[0]}>
        {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />}
      </Field>
      <Field label="Tipo">{(a) => <OptionSelect {...a} value={kind} onChange={setKind} options={ASSET_KIND_LABELS} />}</Field>
      <Field label={kind === "debt" ? "Cuánto se debe" : "Saldo actual"} error={errors.balance?.[0]} hint={kind === "debt" ? "Escríbelo en positivo; resta del total." : undefined}>
        {(a) => <NumberInput {...a} value={balance} onChange={setBalance} />}
      </Field>
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={asset?.created_by} />
    </FormDrawer>
  );
}
