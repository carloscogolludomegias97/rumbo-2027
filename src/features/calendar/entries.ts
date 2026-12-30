import type { Row } from "@/lib/data/tables";
import { formatTime, toDateStr, zonedToUtc, type DateStr } from "@/lib/dates";
import { expandEvents, occurrenceDays, type Occurrence } from "@/lib/calendar/expand";
import type { Enums } from "@/lib/supabase/database.types";
import type { Span } from "./layout";

interface Base {
  key: string;
  title: string;
  project: Enums<"project">;
  visibility: Enums<"visibility">;
  /** Con hora de inicio y fin; si no, va en la franja de día completo. */
  time: { start: Date; end: Date } | null;
}

export type Entry = Base &
  (
    | { kind: "event"; occurrence: Occurrence }
    | { kind: "task"; task: Row<"tasks"> }
    | { kind: "payment"; href: "/casa" | "/boda"; amount: number }
  );

export interface CalendarSources {
  events: Row<"events">[];
  tasks: Row<"tasks">[];
  house: Row<"house_payments">[];
  wedding: Row<"wedding_payments">[];
}

export interface CalendarFilters {
  project: Enums<"project"> | "all";
  visibility: Enums<"visibility"> | "all";
}

/** Todo lo que cae en los días visibles, agrupado por día y ordenado. */
export function buildEntries(sources: CalendarSources, days: DateStr[], filters: CalendarFilters): Map<DateStr, Entry[]> {
  const map = new Map<DateStr, Entry[]>(days.map((d) => [d, []]));
  const keep = (project: Enums<"project">, visibility: Enums<"visibility">) =>
    (filters.project === "all" || filters.project === project) &&
    (filters.visibility === "all" || filters.visibility === visibility);
  const add = (day: DateStr, entry: Entry) => {
    if (keep(entry.project, entry.visibility)) map.get(day)?.push(entry);
  };

  const from = zonedToUtc(days[0]);
  const to = zonedToUtc(days[days.length - 1], "23:59:59");
  for (const o of expandEvents(sources.events, from, to)) {
    const { title, project, visibility, all_day } = o.event;
    const long = o.end.getTime() - o.start.getTime() >= 86_400_000;
    const time = all_day || long ? null : { start: o.start, end: o.end };
    for (const day of occurrenceDays(o)) {
      add(day, { kind: "event", key: o.key, title, project, visibility, time, occurrence: o });
    }
  }
  for (const task of sources.tasks) {
    if (!task.due_date || !map.has(task.due_date)) continue;
    const start = task.due_time ? zonedToUtc(task.due_date, task.due_time) : null;
    add(task.due_date, {
      kind: "task",
      key: `task:${task.id}`,
      title: task.title,
      project: task.project,
      visibility: task.visibility,
      time: start ? { start, end: new Date(start.getTime() + 30 * 60_000) } : null,
      task,
    });
  }
  const payments = [
    ...sources.house.map((p) => ({ p, project: "casa" as const, href: "/casa" as const })),
    ...sources.wedding.map((p) => ({ p, project: "boda" as const, href: "/boda" as const })),
  ];
  for (const { p, project, href } of payments) {
    if (p.paid_date) continue;
    add(p.due_date, {
      kind: "payment", key: `payment:${p.id}`, title: p.concept, project, visibility: p.visibility,
      time: null, href, amount: Number(p.amount),
    });
  }
  for (const list of map.values()) {
    list.sort(
      (a, b) =>
        (a.time?.start.getTime() ?? 0) - (b.time?.start.getTime() ?? 0) || a.title.localeCompare(b.title, "es"),
    );
  }
  return map;
}

const minutes = (d: Date) => {
  const [h, m] = formatTime(d).split(":").map(Number);
  return h * 60 + m;
};

/** Tramo de una entrada con hora dentro de un día concreto. */
export function spanInDay(entry: Entry, day: DateStr): Span | null {
  if (!entry.time) return null;
  const { start, end } = entry.time;
  return {
    id: entry.key,
    start: toDateStr(start) < day ? 0 : minutes(start),
    end: toDateStr(end) > day ? 1440 : minutes(end),
  };
}

/** «09:30 a 11:00», o null en lo que no tiene hora. */
export function timeLabel(entry: Entry): string | null {
  if (!entry.time) return null;
  const start = formatTime(entry.time.start);
  return entry.kind === "event" ? `${start} a ${formatTime(entry.time.end)}` : start;
}
