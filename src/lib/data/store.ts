import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { SyncedTable } from "./tables";

export type JsonRow = { id: string; [column: string]: unknown };

export type OutboxOp = { seq?: number; userId: string; table: SyncedTable; queuedAt: number } & (
  | { type: "upsert"; rows: JsonRow[]; ignoreConflictOn?: string }
  | { type: "update"; id: string; patch: Record<string, unknown> }
  | { type: "delete"; id: string }
);

interface RumboDB extends DBSchema {
  outbox: { key: number; value: OutboxOp };
  kv: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<RumboDB>> | undefined;

function db() {
  dbPromise ??= openDB<RumboDB>("rumbo", 1, {
    upgrade(d) {
      d.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true });
      d.createObjectStore("kv");
    },
  });
  return dbPromise;
}

// ── Cola de mutaciones ──
type Listener = () => void;
const listeners = new Set<Listener>();
// Copia en memoria para leer de forma síncrona al pintar y al mezclar con el servidor.
let ops: OutboxOp[] = [];
let loaded: Promise<void> | undefined;

function emit() {
  for (const l of listeners) l();
}

export function loadOutbox() {
  loaded ??= (async () => {
    ops = await (await db()).getAll("outbox");
    emit();
  })();
  return loaded;
}

/** Relee la cola: otra pestaña puede haberla vaciado. */
export async function reloadOutbox() {
  ops = await (await db()).getAll("outbox");
  emit();
  return ops;
}

export function pendingOps() {
  return ops;
}

export function subscribeOutbox(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export async function enqueue(op: OutboxOp) {
  await loadOutbox();
  const seq = await (await db()).add("outbox", op);
  ops = [...ops, { ...op, seq }];
  emit();
}

export async function dequeue(seq: number) {
  await (await db()).delete("outbox", seq);
  ops = ops.filter((o) => o.seq !== seq);
  emit();
}

// ── Clave-valor (caché de consultas) ──
export async function kvGet<T>(key: string) {
  return (await (await db()).get("kv", key)) as T | undefined;
}
export async function kvSet(key: string, value: unknown) {
  await (await db()).put("kv", value, key);
}
export async function kvDel(key: string) {
  await (await db()).delete("kv", key);
}

/** Borra todo rastro local: al cerrar sesión o al entrar con otra cuenta. */
export async function clearLocalData() {
  const d = await db();
  await Promise.all([d.clear("outbox"), d.clear("kv")]);
  ops = [];
  emit();
  if ("caches" in globalThis) {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("rumbo-vistas")).map((n) => caches.delete(n)));
  }
}
