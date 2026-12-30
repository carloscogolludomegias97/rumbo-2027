import { parseDate } from "./parse";
import { words } from "./text";
import { COLUMN_ROLES, DATE_FORMATS, type Cell, type ColumnRole, type DateFormat, type Grid, type Mapping } from "./types";

/** El separador cuyo número de apariciones se repite en más líneas. */
export function detectDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).slice(0, 60).map((l) => l.replace(/"[^"]*"/g, ""));
  let best = ";";
  let bestScore = 0;
  for (const d of [";", "\t", "|", ","]) {
    const freq = new Map<number, number>();
    for (const line of lines) {
      const n = line.split(d).length - 1;
      if (n > 0) freq.set(n, (freq.get(n) ?? 0) + 1);
    }
    const score = Math.max(0, ...freq.values());
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

/** De más a menos preferida. */
const KEYWORDS: Record<ColumnRole, string[]> = {
  date: ["fecha operacion", "fecha de operacion", "f operacion", "fecha contable", "fecha", "f valor", "fecha valor", "date"],
  description: ["concepto", "descripcion", "movimiento", "detalle", "observaciones", "description"],
  amount: ["importe", "cantidad", "amount"],
  debit: ["cargo", "cargos", "debe", "debito", "gastos"],
  credit: ["abono", "abonos", "haber", "credito", "ingresos"],
  balance: ["saldo", "disponible", "balance"],
};

function rankColumn(header: string, role: ColumnRole): number {
  const padded = ` ${header} `;
  if (role !== "date" && padded.includes(" fecha ")) return Infinity;
  const list = KEYWORDS[role];
  // «fecha valor» contiene «fecha»: gana la coincidencia más larga.
  let rank = Infinity;
  let length = 0;
  list.forEach((k, i) => {
    if (padded.includes(` ${k} `) && k.length > length) {
      rank = i;
      length = k.length;
    }
  });
  return rank;
}

export function guessColumns(header: Cell[]): Record<ColumnRole, number | null> {
  const cells = header.map((c) => words(String(c ?? "")));
  const used = new Set<number>();
  const out = {} as Record<ColumnRole, number | null>;
  for (const role of COLUMN_ROLES) {
    let best: number | null = null;
    let bestRank = Infinity;
    cells.forEach((cell, i) => {
      const rank = used.has(i) ? Infinity : rankColumn(cell, role);
      if (rank < bestRank) {
        best = i;
        bestRank = rank;
      }
    });
    out[role] = best;
    if (best !== null) used.add(best);
  }
  return out;
}

/** Fila de encabezados entre el preámbulo del banco; -1 si el archivo empieza por datos. */
export function detectHeaderRow(grid: Grid): number {
  let best = -1;
  let bestScore = 1;
  grid.slice(0, 50).forEach((row, i) => {
    const c = guessColumns(row);
    const hasMoney = c.amount !== null || c.debit !== null || c.credit !== null;
    const score = COLUMN_ROLES.filter((r) => c[r] !== null).length + (c.date !== null && hasMoney ? 3 : 0);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  if (best >= 0) return best;
  const startsWithData = grid[0]?.some((c) => DATE_FORMATS.some((f) => parseDate(c, f) !== null));
  return startsWithData ? -1 : 0;
}

export function guessDateFormat(values: Cell[]): DateFormat {
  const sample = values.filter((v) => v !== null && v !== "").slice(0, 200);
  let best: DateFormat = "DD/MM/YYYY";
  let bestHits = 0;
  for (const format of DATE_FORMATS) {
    // Las celdas ya en ISO valen para cualquier formato: no deben decidir.
    const hits = sample.filter((v) =>
      format !== "YYYY-MM-DD" && /^\d{4}-/.test(String(v)) ? false : parseDate(v, format) !== null,
    ).length;
    if (hits > bestHits) {
      best = format;
      bestHits = hits;
    }
  }
  return best;
}

export function guessMapping(grid: Grid, headerIndex: number): Mapping {
  const columns = guessColumns(headerIndex >= 0 ? (grid[headerIndex] ?? []) : []);
  const data = grid.slice(headerIndex + 1);
  if (columns.date === null) {
    const first = data[0] ?? [];
    const i = first.findIndex((c) => DATE_FORMATS.some((f) => parseDate(c, f) !== null));
    columns.date = i >= 0 ? i : null;
  }
  const dateColumn = columns.date;
  return { ...columns, dateFormat: guessDateFormat(dateColumn === null ? [] : data.map((r) => r[dateColumn] ?? null)), invert: false };
}

export const headerSignature = (header: Cell[]) => header.map((c) => words(String(c ?? ""))).join("|");
