"use client";

import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider, type PersistedClient, type Persister } from "@tanstack/react-query-persist-client";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { fetchTable, flush, setRows, tableKey } from "./engine";
import { SESSION_KEY, useSession } from "./session";
import { kvDel, kvGet, kvSet, loadOutbox, pendingOps, subscribeOutbox, type JsonRow } from "./store";
import { SYNCED_TABLES } from "./tables";

const DAY = 86_400_000;

const persister: Persister = {
  persistClient: (client: PersistedClient) => kvSet("queries", client),
  restoreClient: () => kvGet<PersistedClient>("queries"),
  removeClient: () => kvDel("queries"),
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    // gcTime va a setTimeout, que desborda a los 24,8 días y vaciaría la copia al instante; caduca por maxAge.
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, gcTime: Infinity, retry: 1 } } }),
  );
  return (
    <PersistQueryClientProvider client={client} persistOptions={{ persister, maxAge: 90 * DAY, buster: "1" }}>
      {children}
    </PersistQueryClientProvider>
  );
}

/** Tiempo real + reenvío de la cola. Se monta una vez, dentro de la sesión. */
export function LiveSync() {
  const qc = useQueryClient();
  const { userId, household } = useSession();

  useEffect(() => {
    if (!navigator.onLine) return;
    // Copia de todo, para que cualquier vista abra sin red aunque no se haya visitado.
    // Con un respiro: primero carga lo que pide la vista actual.
    const timer = setTimeout(() => {
      for (const table of SYNCED_TABLES) void qc.prefetchQuery({ queryKey: tableKey(table), queryFn: () => fetchTable(table), staleTime: 3_600_000 });
    }, 1_000);
    return () => clearTimeout(timer);
  }, [qc, household.id]);

  useEffect(() => {
    const run = () => {
      if (document.visibilityState === "visible" && navigator.onLine && pendingOps().length > 0) void flush(qc, userId);
    };
    void loadOutbox().then(run);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    const timer = setInterval(run, 20_000);
    return () => {
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", run);
      clearInterval(timer);
    };
  }, [qc, userId]);

  useEffect(() => {
    const supabase = getBrowserClient();
    let channel = supabase.channel(`hogar-${household.id}`);
    for (const table of SYNCED_TABLES) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, (payload) => {
        if (!qc.getQueryData(tableKey(table))) return;
        const row = (payload.eventType === "DELETE" ? payload.old : payload.new) as JsonRow;
        // Si hay un cambio local pendiente sobre la fila, manda el local hasta que se envíe.
        const pending = pendingOps().some(
          (op) => op.table === table && (op.type === "upsert" ? op.rows.some((r) => r.id === row.id) : op.id === row.id),
        );
        if (pending) return;
        setRows(qc, table, (rows) => {
          const rest = rows.filter((r) => r.id !== row.id);
          return payload.eventType === "DELETE" ? rest : [...rest, row];
        });
      });
    }
    for (const table of ["household_members", "households"]) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        void qc.invalidateQueries({ queryKey: SESSION_KEY });
        void qc.invalidateQueries({ queryKey: ["table"] });
      });
    }
    let connectedBefore = false;
    channel.subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      // Tras una reconexión puede haberse perdido algún cambio.
      if (connectedBefore) void qc.invalidateQueries({ queryKey: ["table"] });
      connectedBefore = true;
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc, household.id]);

  return null;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

export function usePendingCount() {
  return useSyncExternalStore(subscribeOutbox, () => pendingOps().length, () => 0);
}
