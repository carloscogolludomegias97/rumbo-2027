import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fromGoogle, GoogleProvider, toGoogle } from "./google";
import { ReadOnlyError, ReauthError, StaleError, type EventData } from "./types";

const event: EventData = {
  title: "Visita de obra", description: null, location: "Madrid", all_day: false, rrule: null, exdates: [],
  starts_at: "2027-07-01T08:00:00.000Z", ends_at: "2027-07-01T09:00:00.000Z",
};

describe("conversión", () => {
  it("lee fechas de día completo en hora de Madrid", () => {
    const { data } = fromGoogle({ id: "a", summary: " ", start: { date: "2027-07-01" }, end: { date: "2027-07-02" } });
    expect(data).toMatchObject({ title: "Sin título", all_day: true, starts_at: "2027-06-30T22:00:00.000Z", ends_at: "2027-07-01T22:00:00.000Z" });
  });

  it("ida y vuelta de una serie con excepciones", () => {
    const series = { ...event, rrule: "FREQ=WEEKLY", exdates: ["2027-07-08T08:00:00.000Z"] };
    const body = toGoogle(series);
    expect(body.recurrence).toEqual(["RRULE:FREQ=WEEKLY", "EXDATE:20270708T080000Z"]);
    const back = fromGoogle({
      id: "a", summary: body.summary, recurrence: body.recurrence,
      start: { dateTime: series.starts_at }, end: { dateTime: series.ends_at },
    });
    expect(back.data).toMatchObject({ rrule: series.rrule, exdates: series.exdates, starts_at: series.starts_at });
  });

  it("no repite como EXDATE las ocurrencias que Google ya guarda aparte", () => {
    const series = { ...event, rrule: "FREQ=WEEKLY", exdates: ["2027-07-08T08:00:00.000Z"] };
    expect(toGoogle(series, new Set(["20270708T080000Z"])).recurrence).toEqual(["RRULE:FREQ=WEEKLY"]);
  });

  it("marca borrados y ocurrencias sueltas", () => {
    const r = fromGoogle({ id: "a_1", status: "cancelled", recurringEventId: "a", originalStartTime: { dateTime: "2027-07-08T10:00:00+02:00" } });
    expect(r.data).toBeNull();
    expect(r.exceptionOf).toEqual({ externalId: "a", originalStart: "2027-07-08T08:00:00.000Z" });
  });
});

describe("GoogleProvider", () => {
  type Handler = (url: URL, init: RequestInit) => Response;
  let calls: { url: URL; init: RequestInit }[];
  const json = (body: unknown, status = 200) => Response.json(body, { status });
  const serve = (handler: Handler) => {
    calls = [];
    vi.stubGlobal("fetch", (input: string, init: RequestInit = {}) => {
      const url = new URL(input);
      if (url.host === "oauth2.googleapis.com") return Promise.resolve(json({ access_token: "acceso" }));
      calls.push({ url, init });
      return Promise.resolve(handler(url, init));
    });
    return new GoogleProvider({ refreshToken: "r" }, "primary");
  };

  beforeEach(() => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secreto");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("recorre las páginas con el syncToken y guarda el nuevo", async () => {
    const p = serve((url) =>
      url.searchParams.get("pageToken") ? json({ items: [{ id: "b" }], nextSyncToken: "t2" }) : json({ items: [{ id: "a" }], nextPageToken: "p2" }),
    );
    const r = await p.pull("t1", []);
    expect(r.events.map((e) => e.externalId)).toEqual(["a", "b"]);
    expect(r.nextToken).toBe("t2");
    expect(calls.every((c) => c.url.searchParams.get("syncToken") === "t1" && !c.url.searchParams.has("timeMin"))).toBe(true);
  });

  it("con el syncToken caducado relee todo y detecta lo borrado", async () => {
    const p = serve((url) => {
      if (url.pathname.endsWith("/borrado")) return json({}, 404);
      return url.searchParams.has("syncToken") ? json({}, 410) : json({ items: [{ id: "a", start: { date: "2027-01-01" }, end: { date: "2027-01-02" } }], nextSyncToken: "t9" });
    });
    const r = await p.pull("viejo", [{ externalId: "a", etag: null }, { externalId: "borrado", etag: null }]);
    expect(r.nextToken).toBe("t9");
    expect(r.events.find((e) => e.externalId === "borrado")?.data).toBeNull();
    expect(r.events.find((e) => e.externalId === "a")?.data).not.toBeNull();
  });

  it("al crear usa un id propio y, si ya existía, lo actualiza en vez de duplicar", async () => {
    const p = serve((_, init) => (init.method === "POST" ? json({}, 409) : json({ id: "abcd", etag: "e2" })));
    await expect(p.create("ab-cd", event)).resolves.toEqual({ externalId: "abcd", etag: "e2" });
    expect(calls.map((c) => c.init.method)).toEqual(["POST", "GET", "PATCH"]);
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ id: "abcd" });
  });

  it("distingue conflicto, sólo lectura y acceso retirado", async () => {
    const link = { externalId: "a", etag: "e1" };
    await expect(serve(() => json({}, 412)).update(link, event, [])).rejects.toBeInstanceOf(StaleError);
    expect(new Headers(calls[0].init.headers).get("if-match")).toBe("e1");
    await expect(serve(() => json({}, 403)).update(link, event, [])).rejects.toBeInstanceOf(ReadOnlyError);
    await expect(serve(() => json({}, 401)).update(link, event, [])).rejects.toBeInstanceOf(ReauthError);
  });
});
