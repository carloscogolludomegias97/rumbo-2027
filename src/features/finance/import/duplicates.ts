import { diffDays } from "@/lib/dates";
import { normalizeText } from "./text";
import type { ParsedRow } from "./types";

/** fecha|importe con signo|descripción|nº de aparición dentro del archivo. */
export function hashKeys(rows: ParsedRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const signed = (r.kind === "expense" ? -r.amount : r.amount).toFixed(2);
    const base = `${r.date}|${signed}|${normalizeText(r.description)}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return `${base}|${n}`;
  });
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type DuplicateState = "duplicate" | "possible" | null;

interface Existing {
  date: string;
  kind: "income" | "expense";
  amount: number;
  import_hash: string | null;
  created_by: string;
}

/** Cada movimiento existente justifica como mucho un aviso. */
export function findDuplicates(rows: ParsedRow[], hashes: string[], existing: Existing[], userId: string): DuplicateState[] {
  // La unicidad en la base es por persona.
  const own = new Map(existing.filter((t) => t.created_by === userId && t.import_hash).map((t) => [t.import_hash, t]));
  const used = new Set<Existing>();
  const states: DuplicateState[] = hashes.map((h) => {
    const match = own.get(h);
    if (!match) return null;
    used.add(match);
    return "duplicate";
  });
  rows.forEach((r, i) => {
    if (states[i]) return;
    const match = existing.find(
      (t) => !used.has(t) && t.kind === r.kind && Math.abs(t.amount - r.amount) < 0.005 && Math.abs(diffDays(t.date, r.date)) <= 1,
    );
    if (match) {
      used.add(match);
      states[i] = "possible";
    }
  });
  return states;
}
