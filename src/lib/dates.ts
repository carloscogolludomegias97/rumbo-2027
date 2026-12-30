/**
 * Fechas de la app. Todo es zona horaria Europe/Madrid, con independencia de la
 * zona del equipo. Las fechas de calendario (`DateStr`, "YYYY-MM-DD") se tratan
 * como días y se operan en UTC a mediodía, así que nunca cambian de día.
 *
 * Se usa aritmética UTC y Intl con `timeZone` en lugar de date-fns: date-fns
 * opera en hora local de la máquina.
 */

export const APP_TZ = "Europe/Madrid";

/** Fecha de calendario "YYYY-MM-DD" (sin hora ni zona). */
export type DateStr = string;

const DAY_MS = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const tzFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Componentes de pared (hora de Madrid) de un instante. */
function wallClock(ms: number): WallClock {
  const w: WallClock = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const part of tzFormatter.formatToParts(new Date(ms))) {
    switch (part.type) {
      case "year": w.year = Number(part.value); break;
      case "month": w.month = Number(part.value); break;
      case "day": w.day = Number(part.value); break;
      case "hour": w.hour = Number(part.value); break;
      case "minute": w.minute = Number(part.value); break;
      case "second": w.second = Number(part.value); break;
      default: break;
    }
  }
  return w;
}

const pad = (n: number, len = 2): string => String(n).padStart(len, "0");

function fromParts(year: number, month: number, day: number): DateStr {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function parseDateStr(s: DateStr): { year: number; month: number; day: number } {
  const m = DATE_RE.exec(s);
  if (!m) throw new RangeError(`Fecha no válida: ${s}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new RangeError(`Fecha no válida: ${s}`);
  }
  return { year, month, day };
}

/** Mediodía UTC de una fecha de calendario: estable frente a cambios de hora. */
function noonMs(s: DateStr): number {
  const { year, month, day } = parseDateStr(s);
  return Date.UTC(year, month - 1, day, 12);
}

/** Fecha de calendario en Madrid para un instante. */
export function toDateStr(d: Date): DateStr {
  const w = wallClock(d.getTime());
  return fromParts(w.year, w.month, w.day);
}

/** Hoy en Madrid. `now` permite fijar el instante (pruebas). */
export function todayStr(now: Date = new Date()): DateStr {
  return toDateStr(now);
}

/** Desfase de Madrid respecto a UTC en ms, en el instante dado. */
function offsetAt(ms: number): number {
  const w = wallClock(ms);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/**
 * Convierte una hora de pared de Madrid en un `Date` real. Correcto en los
 * cambios de hora. En la hora que no existe (salto de marzo) avanza una hora;
 * en la repetida (octubre) devuelve la primera aparición.
 */
export function zonedToUtc(dateStr: DateStr, time = "00:00"): Date {
  const { year, month, day } = parseDateStr(dateStr);
  const t = TIME_RE.exec(time);
  if (!t) throw new RangeError(`Hora no válida: ${time}`);
  const wall = Date.UTC(year, month - 1, day, Number(t[1]), Number(t[2]), Number(t[3] ?? 0));
  const first = wall - offsetAt(wall);
  const second = wall - offsetAt(first);
  return new Date(offsetAt(first) === offsetAt(second) ? first : second);
}

/** Suma `n` días a una fecha de calendario. */
export function addDaysStr(s: DateStr, n: number): DateStr {
  const d = new Date(noonMs(s) + n * DAY_MS);
  return fromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Suma `n` meses; si el día no existe en el mes destino, usa el último día. */
export function addMonthsStr(s: DateStr, n: number): DateStr {
  const { year, month, day } = parseDateStr(s);
  const total = month - 1 + n;
  const targetYear = year + Math.floor(total / 12);
  const targetMonth = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return fromParts(targetYear, targetMonth + 1, Math.min(day, lastDay));
}

/** Días enteros de `a` a `b` (b − a). Positivo si `b` es posterior. */
export function diffDays(a: DateStr, b: DateStr): number {
  return Math.round((noonMs(b) - noonMs(a)) / DAY_MS);
}

/** "2027-03-05" → "2027-03". */
export function monthKey(s: DateStr): string {
  const { year, month } = parseDateStr(s);
  return `${pad(year, 4)}-${pad(month)}`;
}

export type DateStyle = "short" | "medium" | "long";

/**
 * short "3 mar" · medium "3 mar 2027" · long "miércoles, 3 de marzo de 2027".
 */
export function formatDate(s: DateStr, style: DateStyle = "medium"): string {
  const { year, month, day } = parseDateStr(s);
  const weekday = new Date(noonMs(s)).getUTCDay();
  const monthShort = MONTHS_SHORT[month - 1];
  switch (style) {
    case "short":
      return `${day} ${monthShort}`;
    case "medium":
      return `${day} ${monthShort} ${year}`;
    case "long":
      return `${WEEKDAYS[weekday]}, ${day} de ${MONTHS[month - 1]} de ${year}`;
  }
}

/** "2027-03" → "marzo de 2027". */
export function formatMonth(key: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new RangeError(`Mes no válido: ${key}`);
  return `${MONTHS[Number(m[2]) - 1]} de ${Number(m[1])}`;
}

/** Hora en Madrid: "18:30". */
export function formatTime(d: Date): string {
  const w = wallClock(d.getTime());
  return `${pad(w.hour)}:${pad(w.minute)}`;
}

/** Hoy, mañana, ayer o cuántos días faltan o pasan respecto a `today`. */
export function relativeDay(s: DateStr, today: DateStr = todayStr()): string {
  const diff = diffDays(today, s);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  if (diff > 1) return `En ${diff} días`;
  return `Hace ${-diff} días`;
}
