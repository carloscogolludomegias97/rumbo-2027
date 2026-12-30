import "server-only";
import { toDateStr, zonedToUtc } from "@/lib/dates";
import {
  PULL_PAST_DAYS, ReadOnlyError, ReauthError, StaleError,
  type CalendarProvider, type EventData, type KnownLink, type PullResult, type RemoteEvent,
} from "./types";

const API = "https://www.googleapis.com/calendar/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
];

export interface GoogleCredentials {
  refreshToken: string;
}

interface GDate {
  date?: string;
  dateTime?: string;
}
export interface GEvent {
  id: string;
  status?: string;
  etag?: string;
  updated?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: GDate;
  end?: GDate;
  recurrence?: string[];
  recurringEventId?: string;
  originalStartTime?: GDate;
}

function clientParams() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET");
  return { client_id: id, client_secret: secret };
}

export async function exchangeGoogleCode(code: string, redirectUri: string) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({ ...clientParams(), code, redirect_uri: redirectUri, grant_type: "authorization_code" }),
  });
  if (!res.ok) throw new ReauthError("Google no ha aceptado el código de acceso");
  return (await res.json()) as { refresh_token?: string; access_token: string; id_token?: string; scope: string };
}

export async function revokeGoogleToken(token: string) {
  await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token }) }).catch(() => undefined);
}

const instant = (d: GDate) => (d.date ? zonedToUtc(d.date) : new Date(d.dateTime ?? "")).toISOString();

function parseExdates(lines: string[]) {
  const out: string[] = [];
  for (const line of lines) {
    if (!/^EXDATE/i.test(line)) continue;
    for (const v of line.slice(line.indexOf(":") + 1).split(",")) {
      const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(v.trim());
      if (!m) continue;
      const day = `${m[1]}-${m[2]}-${m[3]}`;
      out.push((m[7] ? new Date(`${day}T${m[4]}:${m[5]}:${m[6]}Z`) : zonedToUtc(day, m[4] ? `${m[4]}:${m[5]}` : "00:00")).toISOString());
    }
  }
  return out;
}

export function fromGoogle(g: GEvent): RemoteEvent {
  const base = {
    externalId: g.id,
    etag: g.etag ?? null,
    updatedAt: g.updated ? new Date(g.updated) : null,
    exceptionOf:
      g.recurringEventId && g.originalStartTime
        ? { externalId: g.recurringEventId, originalStart: instant(g.originalStartTime) }
        : undefined,
  };
  if (g.status === "cancelled" || !g.start || !g.end) return { ...base, data: null };
  const rule = g.recurrence?.find((l) => /^RRULE:/i.test(l));
  return {
    ...base,
    data: {
      title: (g.summary?.trim() || "Sin título").slice(0, 500),
      description: g.description ?? null,
      location: g.location ?? null,
      starts_at: instant(g.start),
      ends_at: instant(g.end),
      all_day: Boolean(g.start.date),
      rrule: rule ? rule.slice(6) : null,
      exdates: parseExdates(g.recurrence ?? []),
    },
  };
}

const stamp = (iso: string) => iso.replace(/[-:]|\.\d{3}/g, "");

export function toGoogle(data: EventData, exceptionStarts: ReadonlySet<string> = new Set()) {
  const point = (iso: string) =>
    data.all_day
      ? { date: toDateStr(new Date(iso)), dateTime: null, timeZone: null }
      : { dateTime: iso, timeZone: "Europe/Madrid", date: null };
  const recurrence: string[] = [];
  if (data.rrule) {
    recurrence.push(`RRULE:${data.rrule}`);
    for (const d of data.exdates) {
      const iso = new Date(d).toISOString();
      const value = data.all_day ? toDateStr(new Date(d)).replaceAll("-", "") : stamp(iso);
      // Google guarda las excepciones aparte; repetirlas como EXDATE las borraría.
      if (exceptionStarts.has(value)) continue;
      recurrence.push(data.all_day ? `EXDATE;VALUE=DATE:${value}` : `EXDATE:${value}`);
    }
  }
  return {
    summary: data.title,
    description: data.description ?? "",
    location: data.location ?? "",
    start: point(data.starts_at),
    end: point(data.ends_at),
    recurrence,
  };
}

export class GoogleProvider implements CalendarProvider {
  private accessToken?: string;

  constructor(
    private readonly credentials: GoogleCredentials,
    private readonly calendarId: string,
  ) {}

  private async token() {
    if (this.accessToken) return this.accessToken;
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({ ...clientParams(), refresh_token: this.credentials.refreshToken, grant_type: "refresh_token" }),
    });
    if (res.status === 400 || res.status === 401) throw new ReauthError("Google ha retirado el acceso. Vuelve a conectar la cuenta.");
    if (!res.ok) throw new Error(`Google no responde (${res.status})`);
    this.accessToken = ((await res.json()) as { access_token: string }).access_token;
    return this.accessToken;
  }

  private async call(path: string, init: { method?: string; body?: unknown; etag?: string | null } = {}): Promise<Response> {
    const token = await this.token();
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${API}${path}`, {
        method: init.method ?? "GET",
        headers: {
          authorization: `Bearer ${token}`,
          ...(init.body ? { "content-type": "application/json" } : {}),
          ...(init.etag ? { "if-match": init.etag } : {}),
        },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
      let limited = res.status === 429 || res.status >= 500;
      if (res.status === 403) limited = /rateLimitExceeded/i.test(await res.clone().text());
      if (limited && attempt < 3) {
        await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
        continue;
      }
      if (res.status === 401) throw new ReauthError("Google ha retirado el acceso. Vuelve a conectar la cuenta.");
      return res;
    }
  }

  private events(suffix = "") {
    return `/calendars/${encodeURIComponent(this.calendarId)}/events${suffix}`;
  }

  async pull(token: string | null, links: KnownLink[]): Promise<PullResult> {
    const items: GEvent[] = [];
    let page: string | undefined;
    let next: string | null = null;
    do {
      const q = new URLSearchParams({ maxResults: "2500", singleEvents: "false" });
      if (token) q.set("syncToken", token);
      else q.set("timeMin", new Date(Date.now() - PULL_PAST_DAYS * 86_400_000).toISOString());
      if (page) q.set("pageToken", page);
      const res = await this.call(this.events(`?${q}`));
      // Token caducado: lectura completa, que además revela lo borrado entretanto.
      if (res.status === 410 && token) return this.pullFull(links);
      if (!res.ok) throw new Error(`Google Calendar ha respondido ${res.status}`);
      const body = (await res.json()) as { items?: GEvent[]; nextPageToken?: string; nextSyncToken?: string };
      items.push(...(body.items ?? []));
      page = body.nextPageToken;
      next = body.nextSyncToken ?? next;
    } while (page);
    return { events: items.map(fromGoogle), nextToken: next };
  }

  private async pullFull(links: KnownLink[]): Promise<PullResult> {
    const full = await this.pull(null, links);
    const seen = new Set(full.events.map((e) => e.externalId));
    // Lo no visto puede estar borrado o ser anterior a la ventana: se comprueba uno a uno.
    for (const link of links) {
      if (seen.has(link.externalId)) continue;
      const res = await this.call(this.events(`/${encodeURIComponent(link.externalId)}`));
      if (res.status === 404 || res.status === 410) {
        full.events.push({ externalId: link.externalId, etag: null, updatedAt: null, data: null });
      } else if (res.ok) full.events.push(fromGoogle((await res.json()) as GEvent));
    }
    return full;
  }

  async create(eventId: string, data: EventData): Promise<KnownLink> {
    // El id propio (hexadecimal, válido para Google) evita duplicar si se corta la respuesta.
    const id = eventId.replaceAll("-", "");
    let res = await this.call(this.events(), { method: "POST", body: { ...toGoogle(data), id } });
    if (res.status === 409) {
      const existing = await this.call(this.events(`/${id}`));
      const current = existing.ok ? ((await existing.json()) as GEvent) : null;
      res =
        current && current.status !== "cancelled"
          ? await this.call(this.events(`/${id}`), { method: "PATCH", body: toGoogle(data) })
          : await this.call(this.events(), { method: "POST", body: toGoogle(data) });
    }
    return this.result(res);
  }

  async update(link: KnownLink, data: EventData, links: KnownLink[]): Promise<KnownLink> {
    const prefix = `${link.externalId}_`;
    const exceptions = new Set(links.filter((l) => l.externalId.startsWith(prefix)).map((l) => l.externalId.slice(prefix.length)));
    return this.result(
      await this.call(this.events(`/${encodeURIComponent(link.externalId)}`), {
        method: "PATCH", body: toGoogle(data, exceptions), etag: link.etag,
      }),
    );
  }

  private async result(res: Response): Promise<KnownLink> {
    if (res.status === 412 || res.status === 404 || res.status === 410) throw new StaleError("Cambió en Google");
    if (res.status === 403) throw new ReadOnlyError("Google no permite modificar este evento");
    if (!res.ok) throw new Error(`Google Calendar ha rechazado el evento (${res.status})`);
    const g = (await res.json()) as GEvent;
    return { externalId: g.id, etag: g.etag ?? null };
  }

  async remove(link: KnownLink) {
    const res = await this.call(this.events(`/${encodeURIComponent(link.externalId)}`), { method: "DELETE" });
    if (!res.ok && ![403, 404, 410].includes(res.status)) throw new Error(`Google no ha borrado el evento (${res.status})`);
  }

  async listCalendars() {
    const res = await this.call("/users/me/calendarList?minAccessRole=writer&maxResults=250");
    if (!res.ok) throw new Error(`Google Calendar ha respondido ${res.status}`);
    const body = (await res.json()) as { items?: { id: string; summary: string; summaryOverride?: string; primary?: boolean }[] };
    return (body.items ?? []).map((c) => ({ id: c.id, name: c.primary ? "Principal" : (c.summaryOverride ?? c.summary) }));
  }
}

