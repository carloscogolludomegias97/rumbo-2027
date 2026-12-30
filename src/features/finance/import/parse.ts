import { parseAmount } from "@/lib/format";
import type { Cell, DateFormat, Grid, Mapping, ParsedRow, RowError } from "./types";

/** Fecha de calendario 'AAAA-MM-DD' o null. No usa zonas horarias. */
export function parseDate(cell: Cell, format: DateFormat): string | null {
  if (typeof cell !== "string") return null;
  const s = cell.trim().split(/[ T]/)[0];
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else {
    const parts = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{2}|\d{4})$/.exec(s);
    if (!parts || format === "YYYY-MM-DD") return null;
    if (parts[4].length !== (format === "DD/MM/YY" ? 2 : 4)) return null;
    y = Number(parts[4]) + (parts[4].length === 2 ? 2000 : 0);
    [d, m] = [Number(parts[1]), Number(parts[3])];
    if (format === "MM/DD/YYYY") [d, m] = [m, d];
  }
  const check = new Date(Date.UTC(y, m - 1, d));
  if (y < 1900 || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return check.toISOString().slice(0, 10);
}

/** Importe con signo. Admite «12,50-», «(12,50)» y «12,50 EUR». */
export function parseCellAmount(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  if (typeof cell !== "string") return null;
  let s = cell.replace(/€|EUR/gi, "").replace(/\s+/g, "");
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    s = s.slice(1, -1);
    sign = -1;
  } else if (s.endsWith("-")) {
    s = s.slice(0, -1);
    sign = -1;
  }
  const n = parseAmount(s);
  return n === null ? null : sign * n;
}

const blank = (c: Cell | undefined) => c === undefined || c === null || String(c).trim() === "";

function amountOf(row: Cell[], mapping: Mapping): number | string {
  if (mapping.amount !== null) {
    const cell = row[mapping.amount];
    if (blank(cell)) return "Falta el importe";
    return parseCellAmount(cell) ?? "El importe no se entiende";
  }
  const read = (i: number | null) => (i === null || blank(row[i]) ? 0 : parseCellAmount(row[i]));
  const debit = read(mapping.debit);
  const credit = read(mapping.credit);
  if (debit === null || credit === null) return "El importe no se entiende";
  if (debit !== 0 && credit !== 0) return "Tiene cargo y abono a la vez";
  if (debit === 0 && credit === 0) return "Falta el importe";
  return debit !== 0 ? -Math.abs(debit) : Math.abs(credit);
}

export function parseRows(grid: Grid, headerIndex: number, mapping: Mapping) {
  const rows: ParsedRow[] = [];
  const errors: RowError[] = [];
  for (let i = headerIndex + 1; i < grid.length; i++) {
    const row = grid[i];
    if (row.every(blank)) continue;
    const fail = (reason: string) =>
      errors.push({ line: i + 1, reason, raw: row.filter((c) => !blank(c)).join(" | ").slice(0, 200) });

    const date = mapping.date === null ? null : parseDate(row[mapping.date] ?? null, mapping.dateFormat);
    if (!date) {
      fail(mapping.date === null ? "No hay columna de fecha" : "La fecha no se entiende");
      continue;
    }
    const value = amountOf(row, mapping);
    if (typeof value === "string") {
      fail(value);
      continue;
    }
    const signed = (mapping.invert ? -value : value);
    const amount = Math.round(Math.abs(signed) * 100) / 100;
    if (amount === 0) {
      fail("El importe es cero");
      continue;
    }
    if (amount > 9_999_999_999.99) {
      fail("El importe es demasiado alto");
      continue;
    }
    const text = mapping.description === null ? "" : String(row[mapping.description] ?? "").replace(/\s+/g, " ").trim();
    rows.push({
      line: i + 1,
      date,
      amount,
      kind: signed < 0 ? "expense" : "income",
      description: text.slice(0, 300) || "Movimiento sin concepto",
    });
  }
  return { rows, errors };
}
