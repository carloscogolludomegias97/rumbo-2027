import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getBrowserClient } from "@/lib/supabase/client";
import { applyOps, isRetryable } from "./merge";
import { dequeue, enqueue, loadOutbox, pendingOps, reloadOutbox, type JsonRow, type OutboxOp } from "./store";
import type { SyncedTable } from "./tables";

export const tableKey = (table: SyncedTable) => ["table", table] as const;

/*
 * El nombre de tabla es dinámico, así que aquí se trabaja con filas JSON.
 * El tipado estricto por tabla lo pone useTable, que es la única puerta de entrada.
 */
interface LooseResult {
  data: JsonRow[] | null;
  error: { code?: string; message: string } | null;
  status: number;
}
interface LooseQuery extends PromiseLike<LooseResult> {
  select(columns?: string): LooseQuery;
  eq(column: string, value: string): LooseQuery;
  order(column: string): LooseQuery;
  range(from: number, to: number): LooseQuery;
  upsert(rows: JsonRow[], options?: { onConflict?: string; ignoreDuplicates?: boolean }): LooseQuery;
  update(patch: Record<string, unknown>): LooseQuery;
  delete(): LooseQuery;
}
function from(table: SyncedTable) {
  return getBrowserClient().from(table) as unknown as LooseQuery;
}

const PAGE = 1000;

export async function fetchTable(table: SyncedTable): Promise<JsonRow[]> {
  await loadOutbox();
  const rows: JsonRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await from(table).select("*").order("id").range(offset, offset + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return applyOps(rows, pendingOps(), table);
}

function send(op: OutboxOp): PromiseLike<LooseResult> {
  switch (op.type) {
    case "upsert":
      return from(op.table)
        .upsert(op.rows, op.ignoreConflictOn ? { onConflict: op.ignoreConflictOn, ignoreDuplicates: true } : undefined)
        .select();
    case "update":
      return from(op.table).update(op.patch).eq("id", op.id).select();
    case "delete":
      return from(op.table).delete().eq("id", op.id);
  }
}

export function setRows(qc: QueryClient, table: SyncedTable, fn: (rows: JsonRow[]) => JsonRow[]) {
  qc.setQueryData<JsonRow[]>(tableKey(table), (rows) => fn(rows ?? []));
}

/** Encola, pinta el cambio al instante e intenta enviarlo. */
export async function mutate(qc: QueryClient, op: OutboxOp) {
  // Una lectura en vuelo podría pisar el cambio optimista.
  await qc.cancelQueries({ queryKey: tableKey(op.table) });
  if (qc.getQueryData(tableKey(op.table))) setRows(qc, op.table, (rows) => applyOps(rows, [op], op.table));
  await enqueue(op);
  void flush(qc, op.userId);
}

let flushing: Promise<void> | undefined;
let again = false;

/** Envía la cola en orden. Sólo una pestaña a la vez. */
export function flush(qc: QueryClient, userId: string): Promise<void> {
  if (flushing) {
    again = true;
    return flushing;
  }
  flushing = (async () => {
    do {
      again = false;
      await withLock(() => drain(qc, userId));
    } while (again);
  })().finally(() => {
    flushing = undefined;
  });
  return flushing;
}

async function withLock(fn: () => Promise<void>) {
  if ("locks" in navigator) await navigator.locks.request("rumbo-outbox", fn);
  else await fn();
}

async function drain(qc: QueryClient, userId: string) {
  const touched = new Set<SyncedTable>();
  for (const op of await reloadOutbox()) {
    if (op.seq === undefined || op.userId !== userId) continue;
    if (!navigator.onLine) break;
    let result: LooseResult;
    try {
      result = await send(op);
    } catch {
      break;
    }
    if (result.error && isRetryable(result.error, result.status)) break;
    await dequeue(op.seq);
    touched.add(op.table);
    if (result.error) {
      toast.error("No se ha podido guardar un cambio", { description: explain(result.error.code) });
      continue;
    }
    if (op.type === "update" && result.data?.length === 0) {
      toast.error("Ese elemento ya no existe", { description: "Lo ha borrado tu pareja o ha dejado de compartirlo." });
    }
  }
  for (const table of touched) {
    if (!pendingOps().some((o) => o.table === table)) void qc.invalidateQueries({ queryKey: tableKey(table) });
  }
}

function explain(code?: string) {
  if (code === "42501") return "No tienes permiso para hacer este cambio.";
  if (code === "23505") return "Ya existe un elemento igual.";
  if (code === "23514" || code === "22P02") return "Hay un valor fuera de rango. Revísalo y vuelve a intentarlo.";
  if (code === "23503") return "Hace referencia a algo que ya no existe.";
  return "El servidor lo ha rechazado. Se ha restaurado el valor anterior.";
}
