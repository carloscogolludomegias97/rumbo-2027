export type Cell = string | number | boolean | null;
export type Grid = Cell[][];

export const DATE_FORMATS = ["DD/MM/YYYY", "DD/MM/YY", "YYYY-MM-DD", "MM/DD/YYYY"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export const COLUMN_ROLES = ["date", "description", "amount", "debit", "credit", "balance"] as const;
export type ColumnRole = (typeof COLUMN_ROLES)[number];

export type Mapping = Record<ColumnRole, number | null> & { dateFormat: DateFormat; invert: boolean };

export interface ParsedRow {
  /** Número de fila en el archivo, desde 1. */
  line: number;
  date: string;
  /** Siempre positivo. */
  amount: number;
  kind: "income" | "expense";
  description: string;
}

export interface RowError {
  line: number;
  reason: string;
  raw: string;
}
