import { RRule, type Options } from "rrule";
import { APP_TZ, toDateStr, zonedToUtc } from "@/lib/dates";
import type { Tables } from "@/lib/supabase/database.types";

export type EventRow = Tables<"events">;

export interface Occurrence {
  /** Única por ocurrencia: id + inicio. */
  key: string;
  event: EventRow;
  start: Date;
  end: Date;
}

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/*
 * rrule trabaja con fechas «flotantes»: se le da la hora local como si fuera UTC
 * y se deshace al final. Así «cada lunes a las 9:00» sigue a las 9:00 tras el cambio de hora.
 */
const toFloating = (d: Date) => new Date(`${toDateStr(d)}T${clock.format(d)}:00Z`);
const fromFloating = (d: Date) => zonedToUtc(d.toISOString().slice(0, 10), d.toISOString().slice(11, 16));

function parseRule(event: EventRow): RRule | null {
  if (!event.rrule) return null;
  try {
    const options: Partial<Options> = RRule.parseString(event.rrule.replace(/^RRULE:/i, ""));
    options.dtstart = toFloating(new Date(event.starts_at));
    // UNTIL con Z es un instante UTC; sin Z ya es hora local.
    if (options.until && /UNTIL=\d{8}T\d{6}Z/i.test(event.rrule)) options.until = toFloating(options.until);
    else if (options.until && /UNTIL=\d{8}(;|$)/i.test(event.rrule)) options.until.setUTCHours(23, 59, 59);
    return new RRule(options);
  } catch {
    return null;
  }
}

/** Ocurrencias que tocan el intervalo [from, to), ordenadas. */
export function expandEvents(events: EventRow[], from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (const event of events) {
    const start = new Date(event.starts_at);
    const duration = new Date(event.ends_at).getTime() - start.getTime();
    const push = (s: Date, e: Date) => {
      if (s < to && (e > from || (e.getTime() === s.getTime() && s >= from))) {
        out.push({ key: `${event.id}:${s.getTime()}`, event, start: s, end: e });
      }
    };
    const rule = parseRule(event);
    if (!rule) {
      push(start, new Date(event.ends_at));
      continue;
    }
    const skipped = new Set(event.exdates.map((d) => new Date(d).getTime()));
    const days = Math.round(duration / 86_400_000);
    for (const floating of rule.between(toFloating(new Date(from.getTime() - duration - 3_600_000)), toFloating(to), true)) {
      const s = fromFloating(floating);
      if (skipped.has(s.getTime())) continue;
      // En día completo la duración son días naturales, no horas (el cambio de hora la altera).
      const e = event.all_day
        ? fromFloating(new Date(floating.getTime() + days * 86_400_000))
        : new Date(s.getTime() + duration);
      push(s, e);
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || a.event.title.localeCompare(b.event.title, "es"));
}

/** Días 'AAAA-MM-DD' que ocupa una ocurrencia (fin exclusivo). */
export function occurrenceDays(o: Occurrence): string[] {
  const last = toDateStr(new Date(Math.max(o.start.getTime(), o.end.getTime() - 1)));
  const days: string[] = [];
  const cursor = new Date(`${toDateStr(o.start)}T12:00:00Z`);
  for (let i = 0; i < 400; i++) {
    const day = cursor.toISOString().slice(0, 10);
    if (day > last) break;
    days.push(day);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function groupByDay(list: Occurrence[]): Map<string, Occurrence[]> {
  const map = new Map<string, Occurrence[]>();
  for (const o of list) for (const day of occurrenceDays(o)) map.set(day, [...(map.get(day) ?? []), o]);
  return map;
}
