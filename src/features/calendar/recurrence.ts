import { toDateStr, zonedToUtc, type DateStr } from "@/lib/dates";

export const REPEAT_LABELS = {
  none: "No se repite",
  DAILY: "Cada día",
  WEEKLY: "Cada semana",
  MONTHLY: "Cada mes",
  YEARLY: "Cada año",
} as const;

export type Repeat = keyof typeof REPEAT_LABELS | "custom";

const SIMPLE = /^(?:RRULE:)?FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(?:;UNTIL=(\d{8})(T\d{6}Z?)?)?$/i;

/** Lo que el formulario sabe representar; cualquier otra regla es «custom» y no se toca. */
export function parseRepeat(rrule: string | null): { repeat: Repeat; until: DateStr } {
  if (!rrule) return { repeat: "none", until: "" };
  const m = SIMPLE.exec(rrule);
  if (!m) return { repeat: "custom", until: "" };
  const [, freq, day, clock] = m;
  let until = "";
  if (day) {
    until = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`;
    if (clock?.toUpperCase().endsWith("Z")) {
      const time = `${clock.slice(1, 3)}:${clock.slice(3, 5)}:${clock.slice(5, 7)}`;
      until = toDateStr(new Date(`${until}T${time}Z`));
    }
  }
  return { repeat: freq.toUpperCase() as Repeat, until };
}

export function buildRrule(repeat: Exclude<Repeat, "custom">, until: DateStr, allDay: boolean): string | null {
  if (repeat === "none") return null;
  if (!until) return `FREQ=${repeat}`;
  // Con hora, Google y CalDAV exigen UNTIL como instante UTC.
  const value = allDay
    ? until.replaceAll("-", "")
    : zonedToUtc(until, "23:59:59").toISOString().replace(/[-:]|\.\d{3}/g, "");
  return `FREQ=${repeat};UNTIL=${value}`;
}
