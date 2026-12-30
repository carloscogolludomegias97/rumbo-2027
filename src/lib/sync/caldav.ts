import "server-only";
import { DAVClient } from "tsdav";
import { createICS, parseICS, removeOccurrenceICS, updateICS } from "./ical";
import {
  PULL_PAST_DAYS, ReadOnlyError, ReauthError, StaleError,
  type CalendarProvider, type EventData, type KnownLink, type PullResult, type RemoteEvent,
} from "./types";

export interface AppleCredentials {
  username: string;
  /** Contraseña de aplicación, nunca la del Apple ID. */
  password: string;
}

const serverUrl = () => process.env.CALDAV_SERVER_URL || "https://caldav.icloud.com";

/** Cada .ics es un recurso; las ocurrencias modificadas viven dentro: "<href>#<fecha original>". */
const split = (externalId: string) => {
  const i = externalId.indexOf("#");
  return i < 0 ? { href: externalId, occurrence: null } : { href: externalId.slice(0, i), occurrence: externalId.slice(i + 1) };
};
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");

export class AppleProvider implements CalendarProvider {
  private client?: DAVClient;

  constructor(
    private readonly credentials: AppleCredentials,
    private readonly calendarUrl: string,
  ) {}

  private async dav() {
    if (this.client) return this.client;
    const client = new DAVClient({
      serverUrl: serverUrl(),
      credentials: this.credentials,
      authMethod: "Basic",
      defaultAccountType: "caldav",
    });
    try {
      await client.login();
    } catch (error) {
      if (/401|unauthor|invalid credentials|homeUrl|principal/i.test(String(error))) {
        throw new ReauthError("iCloud no acepta el correo o la contraseña de aplicación.");
      }
      throw new Error("No se ha podido conectar con iCloud");
    }
    this.client = client;
    return client;
  }

  private url(href: string) {
    return new URL(href, this.calendarUrl).href;
  }

  private headers() {
    const { username, password } = this.credentials;
    return { authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}` };
  }

  private async etags(timeRange: boolean) {
    const client = await this.dav();
    const range = { start: stamp(Date.now() - PULL_PAST_DAYS * 86_400_000), end: stamp(Date.now() + 1100 * 86_400_000) };
    const responses = await client.calendarQuery({
      url: this.calendarUrl,
      props: { "d:getetag": {} },
      filters: {
        "comp-filter": {
          _attributes: { name: "VCALENDAR" },
          "comp-filter": { _attributes: { name: "VEVENT" }, ...(timeRange ? { "time-range": { _attributes: range } } : {}) },
        },
      },
      depth: "1",
    });
    const map = new Map<string, string>();
    for (const r of responses) {
      // Un fallo no puede confundirse con «calendario vacío»: borraría todo.
      if (r.status === 401) throw new ReauthError("iCloud no acepta la contraseña de aplicación.");
      if (r.status >= 400) throw new Error(`iCloud ha respondido ${r.status}`);
      if (r.href && r.props?.getetag !== undefined) map.set(new URL(r.href, this.calendarUrl).pathname, String(r.props.getetag));
    }
    return map;
  }

  async pull(_token: string | null, links: KnownLink[]): Promise<PullResult> {
    const all = await this.etags(false);
    const recent = await this.etags(true);
    const known = new Map<string, KnownLink[]>();
    for (const l of links) {
      const { href } = split(l.externalId);
      known.set(href, [...(known.get(href) ?? []), l]);
    }
    const events: RemoteEvent[] = [];
    const gone = (externalId: string) => events.push({ externalId, etag: null, updatedAt: null, data: null });
    for (const [href, list] of known) if (!all.has(href)) for (const l of list) gone(l.externalId);

    const changed = [
      ...[...known].filter(([href, list]) => all.has(href) && list.some((l) => l.etag !== all.get(href))).map(([href]) => href),
      ...[...recent.keys()].filter((href) => !known.has(href)),
    ];
    const client = await this.dav();
    for (let i = 0; i < changed.length; i += 50) {
      const responses = await client.calendarMultiGet({
        url: this.calendarUrl,
        props: { "d:getetag": {}, "c:calendar-data": {} },
        objectUrls: changed.slice(i, i + 50),
        depth: "1",
      });
      for (const r of responses) {
        const raw = r.props?.calendarData as { _cdata?: string } | string | undefined;
        const ics = typeof raw === "string" ? raw : raw?._cdata;
        if (!r.href || !ics) continue;
        const href = new URL(r.href, this.calendarUrl).pathname;
        const etag = String(r.props?.getetag ?? "") || null;
        let parsed;
        try {
          parsed = parseICS(ics);
        } catch {
          continue;
        }
        const present = new Set<string>();
        // El maestro primero: sus ocurrencias sueltas lo necesitan.
        parsed.sort((a, b) => Number(a.recurrenceId !== null) - Number(b.recurrenceId !== null));
        for (const p of parsed) {
          const externalId = p.recurrenceId ? `${href}#${p.recurrenceId}` : href;
          present.add(externalId);
          events.push({
            externalId, etag, updatedAt: p.updatedAt, data: p.data,
            exceptionOf: p.recurrenceId ? { externalId: href, originalStart: p.recurrenceId } : undefined,
          });
        }
        for (const l of known.get(href) ?? []) if (!present.has(l.externalId)) gone(l.externalId);
      }
    }
    return { events, nextToken: null };
  }

  private async read(href: string) {
    const res = await fetch(this.url(href), { headers: this.headers() });
    if (res.status === 404) throw new StaleError("Ya no existe en iCloud");
    if (!res.ok) throw new Error(`iCloud ha respondido ${res.status}`);
    return { ics: await res.text(), etag: res.headers.get("etag") };
  }

  private async write(href: string, body: string, condition: Record<string, string>): Promise<string | null> {
    const res = await fetch(this.url(href), {
      method: "PUT",
      headers: { ...this.headers(), "content-type": "text/calendar; charset=utf-8", ...condition },
      body,
    });
    if (res.status === 412) throw new StaleError("Cambió en iCloud");
    if (res.status === 403) throw new ReadOnlyError("iCloud no permite modificar este evento");
    if (!res.ok) throw new Error(`iCloud ha rechazado el evento (${res.status})`);
    // iCloud no siempre devuelve el etag tras escribir.
    return res.headers.get("etag") ?? (await this.read(href)).etag;
  }

  async create(eventId: string, data: EventData): Promise<KnownLink> {
    await this.dav();
    const href = new URL(`${eventId}.ics`, this.calendarUrl.replace(/\/?$/, "/")).pathname;
    // Sin If-None-Match: si una respuesta anterior se perdió, se reescribe el mismo recurso.
    return { externalId: href, etag: await this.write(href, createICS(eventId, data), {}) };
  }

  async update(link: KnownLink, data: EventData): Promise<KnownLink> {
    const { href, occurrence } = split(link.externalId);
    const current = await this.read(href);
    if (link.etag && current.etag && link.etag !== current.etag) throw new StaleError("Cambió en iCloud");
    const body = updateICS(current.ics, occurrence, data);
    if (!body) throw new StaleError("La ocurrencia ya no existe en iCloud");
    return { externalId: link.externalId, etag: await this.write(href, body, current.etag ? { "if-match": current.etag } : {}) };
  }

  async remove(link: KnownLink) {
    const { href, occurrence } = split(link.externalId);
    if (occurrence) {
      const current = await this.read(href).catch((e: unknown) => {
        if (e instanceof StaleError) return null;
        throw e;
      });
      const body = current ? removeOccurrenceICS(current.ics, occurrence) : null;
      if (current && body) await this.write(href, body, current.etag ? { "if-match": current.etag } : {});
      return;
    }
    const res = await fetch(this.url(href), { method: "DELETE", headers: this.headers() });
    if (!res.ok && ![403, 404, 410].includes(res.status)) throw new Error(`iCloud no ha borrado el evento (${res.status})`);
  }

  async listCalendars() {
    const client = await this.dav();
    const calendars = await client.fetchCalendars();
    return calendars
      .filter((c) => !c.components || c.components.includes("VEVENT"))
      .map((c) => ({ id: c.url, name: typeof c.displayName === "string" && c.displayName ? c.displayName : "Calendario" }));
  }
}
