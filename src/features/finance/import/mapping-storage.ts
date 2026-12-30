import { COLUMN_ROLES, DATE_FORMATS, type Mapping } from "./types";

const key = (signature: string) => `rumbo.import.${signature}`;

export function loadMapping(signature: string, width: number): Mapping | null {
  try {
    const value = JSON.parse(localStorage.getItem(key(signature)) ?? "null") as Partial<Mapping> | null;
    if (!value || !DATE_FORMATS.includes(value.dateFormat!) || typeof value.invert !== "boolean") return null;
    const valid = COLUMN_ROLES.every((r) => {
      const i = value[r];
      return i === null || (typeof i === "number" && Number.isInteger(i) && i >= 0 && i < width);
    });
    return valid ? (value as Mapping) : null;
  } catch {
    return null;
  }
}

export function saveMapping(signature: string, mapping: Mapping) {
  try {
    localStorage.setItem(key(signature), JSON.stringify(mapping));
  } catch {
    // Sin almacenamiento (modo privado): no es imprescindible.
  }
}
