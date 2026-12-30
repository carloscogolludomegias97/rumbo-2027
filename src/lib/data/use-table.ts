"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchTable, mutate, tableKey } from "./engine";
import { useSession } from "./session";
import type { JsonRow } from "./store";
import { HOUSEHOLD_TABLES, ROW_DEFAULTS, type NewRow, type Row, type RowPatch, type SyncedTable } from "./tables";

const EMPTY: never[] = [];

export interface TableApi<T extends SyncedTable> {
  rows: Row<T>[];
  /** true sólo en la primera carga sin caché. */
  isLoading: boolean;
  error: Error | null;
  /** Funciona sin conexión. Devuelve la fila creada (con su id definitivo). */
  create: (input: NewRow<T>) => Row<T>;
  /** Alta en bloque. `ignoreConflictOn`: columnas únicas cuyo choque se ignora. */
  createMany: (inputs: NewRow<T>[], ignoreConflictOn?: string) => Row<T>[];
  update: (id: string, patch: RowPatch<T>) => void;
  remove: (id: string) => void;
}

/**
 * Única puerta de entrada a los datos: caché persistente, tiempo real,
 * escritura optimista y cola offline.
 */
export function useTable<T extends SyncedTable>(table: T): TableApi<T> {
  const qc = useQueryClient();
  const { userId, household } = useSession();
  const query = useQuery({ queryKey: tableKey(table), queryFn: () => fetchTable(table) });

  const actions = useMemo(() => {
    const build = (input: NewRow<T>): Row<T> => {
      const now = new Date().toISOString();
      const owner = HOUSEHOLD_TABLES.has(table) ? {} : { created_by: userId };
      return {
        ...ROW_DEFAULTS[table],
        ...stripUndefined(input),
        id: (input as { id?: string }).id ?? crypto.randomUUID(),
        household_id: household.id,
        ...owner,
        created_at: now,
        updated_at: now,
      } as unknown as Row<T>;
    };
    const base = () => ({ userId, table, queuedAt: Date.now() });
    const createMany: TableApi<T>["createMany"] = (inputs, ignoreConflictOn) => {
      const rows = inputs.map(build);
      for (let i = 0; i < rows.length; i += 200) {
        void mutate(qc, {
          ...base(),
          type: "upsert",
          rows: rows.slice(i, i + 200) as unknown as JsonRow[],
          ignoreConflictOn,
        });
      }
      return rows;
    };
    return {
      createMany,
      create: (input: NewRow<T>) => createMany([input])[0] as Row<T>,
      update: (id: string, patch: RowPatch<T>) =>
        void mutate(qc, { ...base(), type: "update", id, patch: stripUndefined(patch) }),
      remove: (id: string) => void mutate(qc, { ...base(), type: "delete", id }),
    };
  }, [qc, table, userId, household.id]);

  return {
    rows: (query.data as unknown as Row<T>[] | undefined) ?? EMPTY,
    isLoading: query.isPending,
    error: query.data ? null : query.error,
    ...actions,
  };
}

function stripUndefined(obj: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}
