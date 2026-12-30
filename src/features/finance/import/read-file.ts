import { detectDelimiter } from "./detect";
import type { Cell, Grid } from "./types";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 20_000;

export function decodeText(buffer: ArrayBuffer): string {
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  return utf8.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(buffer) : utf8;
}

/**
 * Siempre matriz de matrices: las cabeceras del archivo nunca se usan como
 * claves de objeto (evita contaminación de prototipos).
 */
export async function readStatement(file: File): Promise<Grid> {
  if (file.size > MAX_FILE_BYTES) throw new Error("El archivo supera los 5 MB.");
  const buffer = await file.arrayBuffer();
  if (/\.xlsx?$/i.test(file.name)) return readWorkbook(buffer);
  if (!/\.(csv|txt|tsv)$/i.test(file.name)) throw new Error("Elige un archivo CSV o Excel (.csv, .xlsx, .xls).");
  const { default: Papa } = await import("papaparse");
  const text = decodeText(buffer);
  return Papa.parse<string[]>(text, { delimiter: detectDelimiter(text) }).data.slice(0, MAX_ROWS);
}

async function readWorkbook(buffer: ArrayBuffer): Promise<Grid> {
  const XLSX = await import("xlsx");
  const book = XLSX.read(buffer, { type: "array", cellNF: true, sheetRows: MAX_ROWS });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) return [];
  const date1904 = Boolean(book.Workbook?.WBProps?.date1904);
  // Las fechas se convierten desde el número de serie, sin pasar por Date: así no se desplazan.
  for (const [address, value] of Object.entries(sheet)) {
    if (address.startsWith("!")) continue;
    const cell = value as { t: string; v: unknown; z?: unknown };
    if (cell.t !== "n" || typeof cell.z !== "string" || !XLSX.SSF.is_date(cell.z)) continue;
    const code = XLSX.SSF.parse_date_code(cell.v as number, { date1904 }) as { y: number; m: number; d: number } | null;
    if (!code) continue;
    cell.t = "s";
    cell.v = `${code.y}-${String(code.m).padStart(2, "0")}-${String(code.d).padStart(2, "0")}`;
  }
  return XLSX.utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: true, defval: "" });
}
