import { addDaysStr, addMonthsStr, formatDate, formatMonth, type DateStr } from "@/lib/dates";

export const CALENDAR_VIEWS = ["dia", "semana", "mes"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

/** Lunes = 0 … domingo = 6. */
export const weekdayIndex = (day: DateStr) => (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;

export const weekStart = (day: DateStr) => addDaysStr(day, -weekdayIndex(day));

export const weekDays = (day: DateStr) => Array.from({ length: 7 }, (_, i) => addDaysStr(weekStart(day), i));

/** Semanas completas (de lunes a domingo) que cubren el mes de `day`. */
export function monthGrid(day: DateStr): DateStr[] {
  const first = `${day.slice(0, 7)}-01`;
  const last = addDaysStr(addMonthsStr(first, 1), -1);
  const days: DateStr[] = [];
  for (let d = weekStart(first); d <= last || weekdayIndex(d) !== 0; d = addDaysStr(d, 1)) days.push(d);
  return days;
}

export function visibleDays(view: CalendarView, cursor: DateStr): DateStr[] {
  return view === "mes" ? monthGrid(cursor) : view === "semana" ? weekDays(cursor) : [cursor];
}

export function step(view: CalendarView, cursor: DateStr, direction: 1 | -1): DateStr {
  if (view === "mes") return addMonthsStr(cursor, direction);
  return addDaysStr(cursor, direction * (view === "semana" ? 7 : 1));
}

export const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase("es") + s.slice(1);

export function periodTitle(view: CalendarView, cursor: DateStr): string {
  if (view === "mes") return capitalize(formatMonth(cursor.slice(0, 7)));
  if (view === "dia") return capitalize(formatDate(cursor, "long"));
  const days = weekDays(cursor);
  const [from, to] = [days[0], days[6]];
  const start =
    from.slice(0, 7) === to.slice(0, 7)
      ? String(Number(from.slice(8)))
      : formatDate(from, from.slice(0, 4) === to.slice(0, 4) ? "short" : "medium");
  return `${start} – ${formatDate(to)}`;
}

export interface Span {
  id: string;
  /** Minutos desde las 00:00. */
  start: number;
  end: number;
}

export interface Placed extends Span {
  column: number;
  /** Columnas del grupo de solapados, para repartir el ancho. */
  columns: number;
}

/** Reparte en columnas los bloques que se solapan. `minLength` es el alto mínimo que se pinta. */
export function layoutColumns(spans: Span[], minLength = 30): Placed[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let ends: number[] = [];
  let clusterEnd = -1;
  const close = () => {
    for (const item of cluster) item.columns = ends.length;
    out.push(...cluster);
    cluster = [];
    ends = [];
  };
  for (const span of sorted) {
    const end = Math.max(span.end, span.start + minLength);
    if (span.start >= clusterEnd) close();
    let column = ends.findIndex((e) => e <= span.start);
    if (column === -1) column = ends.length;
    ends[column] = end;
    clusterEnd = Math.max(clusterEnd, end);
    cluster.push({ ...span, end, column, columns: 1 });
  }
  close();
  return out;
}

export interface Moment {
  date: DateStr;
  time: string;
}

/* Aritmética «de pared»: se opera en UTC para que la duración no dependa del cambio de hora. */
const toMs = (m: Moment) => Date.parse(`${m.date}T${m.time}:00Z`);

export function addMinutes(m: Moment, minutes: number): Moment {
  const iso = new Date(toMs(m) + minutes * 60_000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** Al mover el inicio, el fin se mueve con él. Con campos a medio escribir no cambia. */
export function shiftEnd(oldStart: Moment, newStart: Moment, end: Moment): Moment {
  const delta = (toMs(newStart) - toMs(oldStart)) / 60_000;
  return Number.isFinite(delta) && Number.isFinite(toMs(end)) ? addMinutes(end, delta) : end;
}
