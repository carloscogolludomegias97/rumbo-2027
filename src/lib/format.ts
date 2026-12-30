/**
 * Formato numérico y monetario en es-ES (EUR) y lectura tolerante de importes.
 */

const LOCALE = "es-ES";
/** Espacio de no ruptura: es-ES lo usa entre la cifra y el símbolo (€, %). */
const NBSP = "\u00a0";

export interface MoneyOptions {
  /** 2 por defecto; 0 para importes sin céntimos. */
  decimals?: 0 | 2;
  /** Antepone «+» a los importes positivos (los cero no llevan signo). */
  signed?: boolean;
}

const formatters = new Map<string, Intl.NumberFormat>();

function cachedFormatter(key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const existing = formatters.get(key);
  if (existing) return existing;
  const created = new Intl.NumberFormat(LOCALE, options);
  formatters.set(key, created);
  return created;
}

/** `1234.5` → "1.234,50 €". Valores no finitos se muestran como «—». */
export function formatMoney(n: number, opts: MoneyOptions = {}): string {
  if (!Number.isFinite(n)) return "—";
  const decimals = opts.decimals ?? 2;
  const signed = opts.signed ?? false;
  return cachedFormatter(`money:${decimals}:${signed}`, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: "always",
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(n);
}

/** Número con decimales fijos: `formatNumber(1234.5, 1)` → "1.234,5". */
export function formatNumber(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return "—";
  return cachedFormatter(`number:${decimals}`, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: "always",
  }).format(n);
}

/** `n` ya es un porcentaje: `formatPercent(12.5)` → "12,5 %". */
export function formatPercent(n: number, digits = 1): string {
  return `${formatNumber(n, digits)}${NBSP}%`;
}

const count = (s: string, ch: string): number => s.split(ch).length - 1;

/** ¿Es `value` un entero con grupos de miles válidos separados por `sep`? */
function isGrouped(value: string, sep: string): boolean {
  const parts = value.split(sep);
  if (parts.length < 2) return false;
  const [first, ...rest] = parts;
  return /^\d{1,3}$/.test(first) && rest.every((p) => /^\d{3}$/.test(p));
}

/**
 * Lee un importe escrito por una persona. Acepta:
 * "1.234,56", "1234.56", "1,234.56", "-12,5 €", "1.234" (1234), "12.5" (12.5).
 * Devuelve `null` si no es un importe válido.
 *
 * Reglas: si aparecen coma y punto, el último es el decimal. Una coma sola es
 * decimal. Un punto solo es separador de miles si va seguido de exactamente
 * tres cifras y la parte entera tiene entre 1 y 3 dígitos sin cero inicial.
 */
export function parseAmount(input: string): number | null {
  let s = input.replace(/€|EUR/gi, "").replace(/\s+/g, "");
  let negative = false;
  const sign = /^[+\-\u2212]/.exec(s);
  if (sign) {
    negative = sign[0] !== "+";
    s = s.slice(1);
  }
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  const dots = count(s, ".");
  const commas = count(s, ",");
  let intPart = s;
  let decPart: string | null = null;

  if (dots > 0 && commas > 0) {
    const decSep = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const grpSep = decSep === "." ? "," : ".";
    const idx = s.lastIndexOf(decSep);
    const left = s.slice(0, idx);
    if (!isGrouped(left, grpSep)) return null;
    intPart = left.split(grpSep).join("");
    decPart = s.slice(idx + 1);
  } else if (commas > 0) {
    if (commas === 1) {
      const [a, b] = s.split(",");
      intPart = a;
      decPart = b;
    } else if (isGrouped(s, ",")) {
      intPart = s.split(",").join("");
    } else {
      return null;
    }
  } else if (dots > 0) {
    if (dots === 1) {
      const [a, b] = s.split(".");
      if (b.length === 3 && /^[1-9]\d{0,2}$/.test(a)) {
        intPart = a + b; // "1.234" → miles
      } else {
        intPart = a;
        decPart = b;
      }
    } else if (isGrouped(s, ".")) {
      intPart = s.split(".").join("");
    } else {
      return null;
    }
  }

  if (decPart !== null && !/^\d+$/.test(decPart)) return null;
  if (!/^\d*$/.test(intPart)) return null;

  const normalized = `${intPart || "0"}${decPart !== null ? `.${decPart}` : ""}`;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}
