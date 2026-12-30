"use client";

import { AlertTriangle, CopyCheck } from "lucide-react";
import { useState } from "react";
import { VisibilityToggle } from "@/components/shared/controls";
import { Money } from "@/components/shared/display";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { formatDate } from "@/lib/dates";
import type { Enums } from "@/lib/supabase/database.types";
import type { DuplicateState } from "./duplicates";
import type { ImportResult } from "./step-review";
import type { ParsedRow, RowError } from "./types";

export interface ReviewRow extends ParsedRow {
  hash: string;
  duplicate: DuplicateState;
  include: boolean;
  categoryId: string | null;
}

const PAGE = 100;
const selectClass = "h-9 min-w-0 rounded-lg border border-input bg-card px-2 text-sm pointer-coarse:h-11";

export function ReviewList({
  build, errors, onBack, onDone,
}: { build: () => ReviewRow[]; errors: RowError[]; onBack: () => void; onDone: (r: ImportResult) => void }) {
  const { userId } = useSession();
  const { createMany } = useTable("transactions");
  const { rows: categories } = useTable("categories");
  const [rows, setRows] = useState(build);
  const [visibility, setVisibility] = useState<Enums<"visibility">>("personal");
  const [selection, setSelection] = useState<Set<number> | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const included = rows.filter((r) => r.include);
  const patch = (line: number, p: Partial<ReviewRow>) => setRows((list) => list.map((r) => (r.line === line ? { ...r, ...p } : r)));
  const options = (kind: Enums<"money_kind">) =>
    categories.filter((c) => c.kind === kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>);

  const applyBulk = (id: string) => {
    const category = categories.find((c) => c.id === id);
    if (!category || !selection) return;
    // Sólo a las filas del mismo tipo que la categoría.
    setRows((list) => list.map((r) => (selection.has(r.line) && r.kind === category.kind ? { ...r, categoryId: id } : r)));
  };

  const save = () => {
    createMany(
      included.map((r) => ({
        date: r.date,
        amount: r.amount,
        kind: r.kind,
        description: r.description,
        category_id: r.categoryId,
        visibility,
        paid_by: userId,
        source: "import" as const,
        import_hash: r.hash,
      })),
      "created_by,import_hash",
    );
    const duplicates = rows.filter((r) => r.duplicate === "duplicate").length;
    onDone({ imported: included.length, duplicates, skipped: rows.length - included.length - duplicates, failed: errors.length });
  };

  return (
    <div className="space-y-4">
      {errors.length > 0 ? (
        <Card className="gap-1 px-4 sm:px-5">
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
              <AlertTriangle className="size-4 text-warning" aria-hidden />
              {errors.length === 1 ? "1 fila no se puede leer" : `${errors.length} filas no se pueden leer`}
            </summary>
            <ul className="max-h-64 divide-y overflow-auto text-sm">
              {errors.map((e) => (
                <li key={e.line} className="py-2">
                  <p>Fila {e.line}: {e.reason}</p>
                  <p className="text-xs break-words text-muted-foreground">{e.raw}</p>
                </li>
              ))}
            </ul>
          </details>
        </Card>
      ) : null}
      <Card className="gap-3 px-4 sm:px-5">
        <p className="text-sm">Se guardarán como</p>
        <VisibilityToggle value={visibility} onChange={setVisibility} className="max-w-sm" />
        <p className="text-xs text-muted-foreground">Figurarán como pagados por ti.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setSelection(selection ? null : new Set())}>
            {selection ? "Terminar selección" : "Cambiar categoría en bloque"}
          </Button>
          {selection ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setSelection(new Set(rows.map((r) => r.line)))}>Seleccionar todo</Button>
              <select aria-label="Categoría para las filas seleccionadas" className={selectClass} value="" onChange={(e) => applyBulk(e.target.value)}>
                <option value="">Aplicar a {selection.size} seleccionadas</option>
                <optgroup label="Gasto">{options("expense")}</optgroup>
                <optgroup label="Ingreso">{options("income")}</optgroup>
              </select>
            </>
          ) : null}
        </div>
      </Card>
      <Card className="gap-0 py-0 sm:py-0">
        <ul className="divide-y">
          {rows.slice(0, limit).map((r) => (
            <li key={r.line} className="flex gap-3 px-4 py-3 sm:px-5">
              <Checkbox
                className="mt-1"
                aria-label={`${selection ? "Seleccionar" : "Incluir"} ${r.description}`}
                checked={selection ? selection.has(r.line) : r.include}
                disabled={!selection && r.duplicate === "duplicate"}
                onCheckedChange={(v) => {
                  if (!selection) return patch(r.line, { include: v === true });
                  const next = new Set(selection);
                  if (v === true) next.add(r.line);
                  else next.delete(r.line);
                  setSelection(next);
                }}
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words">{r.description}</span>
                  <Money value={r.kind === "income" ? r.amount : -r.amount} signed className="font-medium" />
                </div>
                <p className="nums text-xs text-muted-foreground">{formatDate(r.date)}</p>
                {r.duplicate ? (
                  <p className="flex items-center gap-1.5 text-xs text-warning">
                    <CopyCheck className="size-3.5" aria-hidden />
                    {r.duplicate === "duplicate" ? "Duplicado: ya se importó" : "Posible duplicado"}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <select
                    aria-label="Tipo"
                    className={selectClass}
                    value={r.kind}
                    // El hash sigue saliendo del archivo, para reconocer la fila en otra importación.
                    onChange={(e) => patch(r.line, { kind: e.target.value === "income" ? "income" : "expense", categoryId: null })}
                  >
                    <option value="expense">Gasto</option>
                    <option value="income">Ingreso</option>
                  </select>
                  <select
                    aria-label="Categoría"
                    className={`${selectClass} flex-1`}
                    value={r.categoryId ?? ""}
                    onChange={(e) => patch(r.line, { categoryId: e.target.value || null })}
                  >
                    <option value="">Sin categoría</option>
                    {options(r.kind)}
                  </select>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {rows.length > limit ? (
        <Button variant="secondary" className="w-full" onClick={() => setLimit(limit + PAGE)}>Ver más</Button>
      ) : null}
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>Volver a columnas</Button>
        <Button disabled={included.length === 0} onClick={save}>
          {included.length === 1 ? "Importar 1 movimiento" : `Importar ${included.length} movimientos`}
        </Button>
      </div>
    </div>
  );
}
