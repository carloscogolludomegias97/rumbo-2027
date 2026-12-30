import type { JsonRow, OutboxOp } from "./store";
import type { SyncedTable } from "./tables";

/** Aplica sobre unas filas los cambios locales que aún no han llegado al servidor. */
export function applyOps(rows: JsonRow[], ops: OutboxOp[], table: SyncedTable): JsonRow[] {
  const relevant = ops.filter((o) => o.table === table);
  if (relevant.length === 0) return rows;
  const map = new Map(rows.map((r) => [r.id, r]));
  for (const op of relevant) {
    if (op.type === "upsert") {
      for (const row of op.rows) map.set(row.id, { ...map.get(row.id), ...row });
    } else if (op.type === "update") {
      const current = map.get(op.id);
      if (current) map.set(op.id, { ...current, ...op.patch });
    } else {
      map.delete(op.id);
    }
  }
  return [...map.values()];
}

/** ¿Es un fallo de red (reintentar) y no un rechazo del servidor (descartar)? */
export function isRetryable(error: { code?: string; message?: string }, status: number) {
  if (status === 0 || status === 401 || status === 408 || status === 429 || status >= 500) return true;
  return !error.code && /fetch|network|load failed/i.test(error.message ?? "");
}
