"use client";

import { useMemo, useState } from "react";
import { OptionSelect } from "@/components/shared/controls";
import { Money } from "@/components/shared/display";
import { Field } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { formatDate } from "@/lib/dates";
import { detectHeaderRow, guessMapping, headerSignature } from "./detect";
import { loadMapping, saveMapping } from "./mapping-storage";
import { parseRows } from "./parse";
import { DATE_FORMATS, type ColumnRole, type Grid, type Mapping, type ParsedRow, type RowError } from "./types";

const ROLE_LABELS: Record<ColumnRole, string> = {
  date: "Fecha",
  description: "Concepto",
  amount: "Importe (con signo)",
  debit: "Cargo (si no hay importe)",
  credit: "Abono (si no hay importe)",
  balance: "Saldo (no se importa)",
};

function initialMapping(grid: Grid, header: number): Mapping {
  const cells = grid[header] ?? [];
  return (header >= 0 ? loadMapping(headerSignature(cells), cells.length) : null) ?? guessMapping(grid, header);
}

export function StepColumns({
  grid, fileName, onBack, onNext,
}: { grid: Grid; fileName: string; onBack: () => void; onNext: (rows: ParsedRow[], errors: RowError[]) => void }) {
  const [header, setHeader] = useState(() => detectHeaderRow(grid));
  const [mapping, setMapping] = useState(() => initialMapping(grid, header));
  const parsed = useMemo(() => parseRows(grid, header, mapping), [grid, header, mapping]);
  const width = useMemo(() => grid.slice(0, 100).reduce((n, r) => Math.max(n, r.length), 0), [grid]);

  const columns: Record<string, string> = { none: "Ninguna" };
  for (let i = 0; i < width; i++) columns[String(i)] = String(grid[header]?.[i] ?? "").trim() || `Columna ${i + 1}`;
  const headers: Record<string, string> = { "-1": "Sin encabezados" };
  grid.slice(0, 40).forEach((row, i) => {
    const text = row.filter((c) => String(c ?? "").trim()).join(", ");
    if (text) headers[String(i)] = `Fila ${i + 1}: ${text.slice(0, 40)}`;
  });
  const ready = mapping.date !== null && (mapping.amount !== null || mapping.debit !== null || mapping.credit !== null);

  return (
    <div className="space-y-4">
      <Card className="gap-4 px-4 sm:px-5">
        <p className="truncate text-sm text-muted-foreground">{fileName}</p>
        <Field label="Fila de encabezados" hint={header > 0 ? `Se ignoran las ${header} filas anteriores.` : undefined}>
          {(a) => (
            <OptionSelect
              {...a}
              value={String(header)}
              options={headers}
              onChange={(v) => {
                setHeader(Number(v));
                setMapping(initialMapping(grid, Number(v)));
              }}
            />
          )}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(ROLE_LABELS) as ColumnRole[]).map((role) => (
            <Field key={role} label={ROLE_LABELS[role]}>
              {(a) => (
                <OptionSelect
                  {...a}
                  value={mapping[role] === null ? "none" : String(mapping[role])}
                  options={columns}
                  onChange={(v) => setMapping({ ...mapping, [role]: v === "none" ? null : Number(v) })}
                />
              )}
            </Field>
          ))}
          <Field label="Formato de fecha">
            {(a) => (
              <OptionSelect
                {...a}
                value={mapping.dateFormat}
                options={Object.fromEntries(DATE_FORMATS.map((f) => [f, f])) as Record<Mapping["dateFormat"], string>}
                onChange={(dateFormat) => setMapping({ ...mapping, dateFormat })}
              />
            )}
          </Field>
        </div>
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          Invertir el signo (los gastos aparecen en positivo)
          <Switch checked={mapping.invert} onCheckedChange={(invert) => setMapping({ ...mapping, invert })} />
        </label>
      </Card>
      <Card className="gap-1 px-4 sm:px-5">
        <h2 className="font-semibold">Vista previa</h2>
        <p className="nums text-sm text-muted-foreground">
          {parsed.rows.length} filas correctas, {parsed.errors.length} con problemas
        </p>
        <ul className="divide-y">
          {parsed.rows.slice(0, 5).map((r) => (
            <li key={r.line} className="flex items-center gap-3 py-2 text-sm">
              <span className="nums w-24 shrink-0 text-muted-foreground">{formatDate(r.date)}</span>
              <span className="min-w-0 flex-1 truncate">{r.description}</span>
              <Money value={r.kind === "income" ? r.amount : -r.amount} signed />
            </li>
          ))}
        </ul>
        {parsed.rows.length === 0 ? (
          <p role="alert" className="py-2 text-sm text-destructive">
            {parsed.errors[0]?.reason ?? "No hay filas que leer"}. Revisa las columnas y el formato de fecha.
          </p>
        ) : null}
      </Card>
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>Cambiar archivo</Button>
        <Button
          disabled={!ready || parsed.rows.length === 0}
          onClick={() => {
            if (header >= 0) saveMapping(headerSignature(grid[header] ?? []), mapping);
            onNext(parsed.rows, parsed.errors);
          }}
        >
          Revisar movimientos
        </Button>
      </div>
    </div>
  );
}
