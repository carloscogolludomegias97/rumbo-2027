import ICAL from "ical.js";
import { APP_TZ, toDateStr, zonedToUtc } from "@/lib/dates";
import type { EventData } from "./types";

const VTIMEZONE = `BEGIN:VTIMEZONE
TZID:Europe/Madrid
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10
END:STANDARD
END:VTIMEZONE`.replaceAll("\n", "\r\n");

const pad = (n: number) => String(n).padStart(2, "0");

/** Hora de pared en una zona IANA → instante. null si la zona no existe. */
function wallToUtc(t: ICAL.Time, tz: string): Date | null {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    });
  } catch {
    return null;
  }
  const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
  const offset = (ms: number) => {
    const p = Object.fromEntries(format.formatToParts(new Date(ms)).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  };
  const first = wall - offset(wall);
  return new Date(wall - offset(first));
}

function toInstant(time: ICAL.Time, tzid: string | undefined, root: ICAL.Component): Date {
  if (time.isDate) return zonedToUtc(`${time.year}-${pad(time.month)}-${pad(time.day)}`);
  if (time.zone === ICAL.Timezone.utcTimezone) return time.toJSDate();
  if (tzid) {
    const known = wallToUtc(time, tzid);
    if (known) return known;
    // Zona propia del archivo (p. ej. nombres de Windows): se usa su VTIMEZONE.
    const vt = root.getAllSubcomponents("vtimezone").find((c) => c.getFirstPropertyValue("tzid") === tzid);
    if (vt) {
      const zoned = time.clone();
      zoned.zone = new ICAL.Timezone(vt);
      return new Date(zoned.toUnixTime() * 1000);
    }
  }
  return wallToUtc(time, APP_TZ) ?? time.toJSDate();
}

function readTime(ev: ICAL.Component, name: string, root: ICAL.Component): { at: Date; isDate: boolean } | null {
  const prop = ev.getFirstProperty(name);
  const value = prop?.getFirstValue();
  if (!prop || !(value instanceof ICAL.Time)) return null;
  return { at: toInstant(value, prop.getFirstParameter("tzid"), root), isDate: value.isDate };
}

const text = (ev: ICAL.Component, name: string) => {
  const v = ev.getFirstPropertyValue(name);
  return v === null || v === undefined || String(v) === "" ? null : String(v);
};

export interface ParsedEvent {
  /** null = maestro de la serie (o evento simple). */
  recurrenceId: string | null;
  updatedAt: Date | null;
  data: EventData;
}

export function parseICS(ics: string): ParsedEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics) as unknown[] as ConstructorParameters<typeof ICAL.Component>[0]);
  const out: ParsedEvent[] = [];
  for (const ev of root.getAllSubcomponents("vevent")) {
    const start = readTime(ev, "dtstart", root);
    if (!start || String(ev.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED") continue;
    let end = readTime(ev, "dtend", root)?.at;
    if (!end) {
      const duration = ev.getFirstPropertyValue("duration");
      const seconds = duration instanceof ICAL.Duration ? duration.toSeconds() : start.isDate ? 86_400 : 0;
      end = start.isDate
        ? zonedToUtc(toDateStr(new Date(start.at.getTime() + seconds * 1000 + 7_200_000)))
        : new Date(start.at.getTime() + seconds * 1000);
    }
    const exdates: string[] = [];
    for (const prop of ev.getAllProperties("exdate")) {
      for (const v of prop.getValues()) {
        if (v instanceof ICAL.Time) exdates.push(toInstant(v, prop.getFirstParameter("tzid"), root).toISOString());
      }
    }
    const rule = ev.getFirstPropertyValue("rrule");
    out.push({
      recurrenceId: readTime(ev, "recurrence-id", root)?.at.toISOString() ?? null,
      updatedAt: (readTime(ev, "last-modified", root) ?? readTime(ev, "dtstamp", root))?.at ?? null,
      data: {
        title: (text(ev, "summary") ?? "Sin título").slice(0, 500),
        description: text(ev, "description"),
        location: text(ev, "location"),
        starts_at: start.at.toISOString(),
        ends_at: (end < start.at ? start.at : end).toISOString(),
        all_day: start.isDate,
        rrule: rule ? String(rule) : null,
        exdates,
      },
    });
  }
  return out;
}

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: APP_TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

function setTime(ev: ICAL.Component, name: string, iso: string, allDay: boolean, add = false) {
  const d = new Date(iso);
  const prop = new ICAL.Property(name);
  if (allDay) {
    prop.resetType("date");
    prop.setValue(ICAL.Time.fromDateString(toDateStr(d)));
  } else {
    prop.setParameter("tzid", APP_TZ);
    prop.setValue(ICAL.Time.fromDateTimeString(`${toDateStr(d)}T${clock.format(d)}`));
  }
  if (!add) ev.removeAllProperties(name);
  ev.addProperty(prop);
}

function writeEvent(ev: ICAL.Component, data: EventData, now: Date) {
  const setText = (name: string, value: string | null) => {
    if (value) ev.updatePropertyWithValue(name, value);
    else ev.removeAllProperties(name);
  };
  setText("summary", data.title);
  setText("description", data.description);
  setText("location", data.location);
  ev.removeAllProperties("duration");
  setTime(ev, "dtstart", data.starts_at, data.all_day);
  setTime(ev, "dtend", data.ends_at, data.all_day);
  ev.removeAllProperties("rrule");
  ev.removeAllProperties("exdate");
  if (data.rrule) {
    ev.updatePropertyWithValue("rrule", ICAL.Recur.fromString(data.rrule));
    for (const d of data.exdates) setTime(ev, "exdate", d, data.all_day, true);
  }
  const utc = ICAL.Time.fromJSDate(now, true);
  ev.updatePropertyWithValue("dtstamp", utc);
  ev.updatePropertyWithValue("last-modified", utc);
  ev.updatePropertyWithValue("sequence", Number(ev.getFirstPropertyValue("sequence") ?? 0) + 1);
}

function parseRoot(ics: string) {
  return new ICAL.Component(ICAL.parse(ics) as unknown[] as ConstructorParameters<typeof ICAL.Component>[0]);
}

function newCalendar() {
  return parseRoot(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Rumbo 2027//ES\r\nCALSCALE:GREGORIAN\r\n${VTIMEZONE}\r\nEND:VCALENDAR`);
}

function addEvent(root: ICAL.Component, uid: string, data: EventData, now: Date) {
  const ev = new ICAL.Component("vevent");
  ev.addPropertyWithValue("uid", uid);
  writeEvent(ev, data, now);
  root.addSubcomponent(ev);
}

export function createICS(uid: string, data: EventData, now = new Date()) {
  const root = newCalendar();
  addEvent(root, uid, data, now);
  return root.toString();
}

/** Calendario completo para el feed de suscripción. */
export function feedICS(name: string, events: { uid: string; data: EventData }[], now = new Date()) {
  const root = newCalendar();
  root.addPropertyWithValue("x-wr-calname", name);
  root.addPropertyWithValue("x-wr-timezone", APP_TZ);
  for (const e of events) addEvent(root, e.uid, e.data, now);
  return root.toString();
}

const findEvent = (root: ICAL.Component, recurrenceId: string | null) =>
  root
    .getAllSubcomponents("vevent")
    .find((ev) => (readTime(ev, "recurrence-id", root)?.at.toISOString() ?? null) === recurrenceId);

/** Modifica sólo lo que Rumbo conoce; asistentes, alarmas y demás se conservan. */
export function updateICS(ics: string, recurrenceId: string | null, data: EventData, now = new Date()): string | null {
  const root = parseRoot(ics);
  const ev = findEvent(root, recurrenceId);
  if (!ev) return null;
  if (!root.getAllSubcomponents("vtimezone").some((v) => v.getFirstPropertyValue("tzid") === APP_TZ)) {
    const tz = newCalendar().getFirstSubcomponent("vtimezone");
    if (tz) root.addSubcomponent(tz);
  }
  // Las ocurrencias con RECURRENCE-ID propio no se repiten como EXDATE.
  const own = new Set(
    root.getAllSubcomponents("vevent").map((e) => readTime(e, "recurrence-id", root)?.at.getTime()).filter((t) => t !== undefined),
  );
  writeEvent(
    ev,
    recurrenceId === null
      ? { ...data, exdates: data.exdates.filter((d) => !own.has(new Date(d).getTime())) }
      : { ...data, rrule: null, exdates: [] },
    now,
  );
  return root.toString();
}

/** Quita una ocurrencia suelta y la excluye del maestro. */
export function removeOccurrenceICS(ics: string, recurrenceId: string): string | null {
  const root = parseRoot(ics);
  const ev = findEvent(root, recurrenceId);
  if (!ev) return null;
  root.removeSubcomponent(ev);
  const master = findEvent(root, null);
  if (master) setTime(master, "exdate", recurrenceId, readTime(master, "dtstart", root)?.isDate ?? false, true);
  return root.getAllSubcomponents("vevent").length > 0 ? root.toString() : null;
}
