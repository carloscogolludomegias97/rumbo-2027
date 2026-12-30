"use client";

import { CheckCircle2, FileUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { haptic } from "@/lib/haptics";
import { detectHeaderRow } from "./detect";
import { readStatement } from "./read-file";
import { StepColumns } from "./step-columns";
import { StepReview, type ImportResult } from "./step-review";
import type { Grid, ParsedRow, RowError } from "./types";

const STEPS = ["Archivo", "Columnas", "Revisión", "Listo"];

type State =
  | { step: 0 }
  | { step: 1; grid: Grid; name: string }
  | { step: 2; grid: Grid; name: string; rows: ParsedRow[]; errors: RowError[] }
  | { step: 3; result: ImportResult };

export function ImportWizard() {
  const [state, setState] = useState<State>({ step: 0 });
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async (file: File) => {
    setError(null);
    setReading(true);
    try {
      const grid = await readStatement(file);
      if (grid.length === 0 || (grid.length === 1 && detectHeaderRow(grid) === 0)) throw new Error("El archivo está vacío.");
      setState({ step: 1, grid, name: file.name });
    } catch (e) {
      // Los errores propios vienen en español; los de las librerías, no.
      setError(e instanceof Error && /[.]$/.test(e.message) && /archivo/i.test(e.message) ? e.message : "No se ha podido leer el archivo.");
    } finally {
      setReading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Importar extracto"
        description={`Paso ${state.step + 1} de 4: ${STEPS[state.step]}`}
        actions={
          <Button variant="ghost" asChild>
            <Link href="/finanzas?vista=movimientos">Volver</Link>
          </Button>
        }
      />
      {state.step === 0 ? (
        <Card className="items-center px-4 py-10 text-center sm:px-5">
          <FileUp className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="max-w-[46ch] text-sm text-muted-foreground">
            Descarga el extracto desde tu banco en CSV o Excel (máximo 5 MB). El archivo se lee en este dispositivo y no se sube.
          </p>
          <label className="inline-flex h-11 cursor-pointer items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground focus-within:ring-[3px] focus-within:ring-ring/50">
            {reading ? "Leyendo archivo" : "Elegir archivo"}
            <input
              type="file"
              accept=".csv,.txt,.tsv,.xlsx,.xls"
              className="sr-only"
              disabled={reading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void open(file);
              }}
            />
          </label>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </Card>
      ) : state.step === 1 ? (
        <StepColumns
          grid={state.grid}
          fileName={state.name}
          onBack={() => setState({ step: 0 })}
          onNext={(rows, errors) => setState({ ...state, step: 2, rows, errors })}
        />
      ) : state.step === 2 ? (
        <StepReview
          rows={state.rows}
          errors={state.errors}
          onBack={() => setState({ step: 1, grid: state.grid, name: state.name })}
          onDone={(result) => {
            haptic();
            toast.success(result.imported === 1 ? "1 movimiento importado" : `${result.imported} movimientos importados`);
            setState({ step: 3, result });
          }}
        />
      ) : (
        <Card className="items-center px-4 py-10 text-center sm:px-5">
          <CheckCircle2 className="size-8 text-success" strokeWidth={1.5} aria-hidden />
          <h2 className="text-lg font-semibold">Importación terminada</h2>
          <ul className="nums text-sm text-muted-foreground">
            <li>Importados: {state.result.imported}</li>
            <li>Ya estaban (duplicados): {state.result.duplicates}</li>
            <li>Sin marcar: {state.result.skipped}</li>
            <li>Filas que no se pudieron leer: {state.result.failed}</li>
          </ul>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/finanzas?vista=movimientos">Ver movimientos</Link>
            </Button>
            <Button variant="outline" onClick={() => setState({ step: 0 })}>Importar otro archivo</Button>
          </div>
        </Card>
      )}
    </>
  );
}
