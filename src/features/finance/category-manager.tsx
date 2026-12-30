"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { chartColor } from "@/components/shared/chart";
import { Segmented } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { categorySchema } from "@/lib/schemas/finance";
import type { Enums } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { CATEGORY_ICONS, CategoryIcon } from "./category-icons";
import { normalizeText } from "./import/text";

export function CategoryManager({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { rows } = useTable("categories");
  const [editing, setEditing] = useState<Row<"categories"> | "new" | null>(null);
  const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name, "es"));
  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Categorías</SheetTitle>
            <SheetDescription>Las comparte todo el hogar.</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden /> Añadir categoría
            </Button>
            {(["expense", "income"] as const).map((kind) => (
              <section key={kind} className="mt-5">
                <h3 className="mb-1 text-sm font-semibold">{kind === "expense" ? "De gasto" : "De ingreso"}</h3>
                <ul className="divide-y">
                  {sorted
                    .filter((c) => c.kind === kind)
                    .map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => setEditing(c)} className="flex min-h-11 w-full items-center gap-3 py-2 text-left">
                          <CategoryIcon category={c} />
                          <span className="min-w-0 flex-1 truncate">{c.name}</span>
                          <span className="text-xs text-muted-foreground">Editar</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        </SheetContent>
      </Sheet>
      {editing ? (
        <CategoryForm
          key={editing === "new" ? "new" : editing.id}
          category={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

function CategoryForm({ category, onClose }: { category?: Row<"categories">; onClose: () => void }) {
  const { rows, create, update, remove } = useTable("categories");
  const [name, setName] = useState(category?.name ?? "");
  const [kind, setKind] = useState<Enums<"money_kind">>(category?.kind ?? "expense");
  const [icon, setIcon] = useState(category?.icon ?? "tag");
  const [slot, setSlot] = useState(category?.color_slot ?? 1);
  const [keywords, setKeywords] = useState(category?.keywords.join(", ") ?? "");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const submit = () => {
    const result = categorySchema.safeParse({
      name,
      kind,
      icon,
      color_slot: slot,
      keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean),
    });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    const clash = rows.some(
      (c) => c.id !== category?.id && c.kind === kind && normalizeText(c.name) === normalizeText(result.data.name),
    );
    if (clash) return setErrors({ name: ["Ya hay una categoría con ese nombre"] });
    if (category) update(category.id, result.data);
    else create(result.data);
    toast.success(category ? "Categoría guardada" : "Categoría añadida");
    onClose();
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => (o ? undefined : onClose())}
      title={category ? "Editar categoría" : "Añadir categoría"}
      submitLabel={category ? "Guardar cambios" : "Añadir categoría"}
      onSubmit={submit}
      deleteTarget="esta categoría y sus presupuestos"
      onDelete={
        category
          ? () => {
              remove(category.id);
              toast.success("Categoría eliminada");
              onClose();
            }
          : undefined
      }
    >
      <Field label="Nombre" error={errors.name?.[0]}>
        {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />}
      </Field>
      {category ? null : (
        <Segmented
          label="Tipo"
          value={kind}
          onChange={setKind}
          options={[
            { value: "expense", label: "Gasto" },
            { value: "income", label: "Ingreso" },
          ]}
        />
      )}
      <div role="group" aria-label="Color" className="flex flex-wrap gap-1">
        {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`Color ${n}`}
            aria-pressed={n === slot}
            onClick={() => setSlot(n)}
            className={cn("flex size-9 items-center justify-center rounded-lg border pointer-coarse:size-11", n === slot ? "border-foreground" : "border-transparent")}
          >
            <span className="size-5 rounded-full" style={{ background: chartColor(n) }} />
          </button>
        ))}
      </div>
      <div role="group" aria-label="Icono" className="flex flex-wrap gap-1">
        {Object.entries(CATEGORY_ICONS).map(([id, { icon: Icon, label }]) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={id === icon}
            onClick={() => setIcon(id)}
            className={cn("flex size-9 items-center justify-center rounded-lg border pointer-coarse:size-11", id === icon ? "border-primary bg-primary/12" : "border-transparent")}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        ))}
      </div>
      <Field label="Palabras clave" hint="Separadas por comas. Sirven para clasificar extractos importados." error={errors.keywords?.[0]}>
        {(a) => <Input {...a} value={keywords} onChange={(e) => setKeywords(e.target.value)} />}
      </Field>
    </FormDrawer>
  );
}
