import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createRecurring } from "@/lib/jobs/daily";
import { AppleProvider } from "@/lib/sync/caldav";
import { decryptSecret, encryptSecret } from "@/lib/sync/crypto";
import { syncAccount } from "@/lib/sync/engine";
import { createICS } from "@/lib/sync/ical";
import type { EventData } from "@/lib/sync/types";
import { admin, cleanup, link, newUser, type TestUser } from "./helpers";

/*
 * Necesita un servidor CalDAV local sin contraseña, p. ej. Radicale:
 *   python -m radicale --storage-filesystem-folder=/tmp/rad --auth-type=none
 */
const server = process.env.CALDAV_SERVER_URL ?? "";
const login = { username: "ana", password: "prueba-1234" };
const headers = { authorization: `Basic ${Buffer.from("ana:prueba-1234").toString("base64")}` };

let ana: TestUser, luis: TestUser, accountId: string, calendar: string;

const data = (patch: Partial<EventData> = {}): EventData => ({
  title: "Dentista", description: null, location: null, starts_at: "2027-03-02T09:00:00.000Z", ends_at: "2027-03-02T10:00:00.000Z",
  all_day: false, rrule: null, exdates: [], ...patch,
});
const put = (name: string, body: string) =>
  fetch(`${calendar}${name}.ics`, { method: "PUT", headers: { ...headers, "content-type": "text/calendar" }, body }).then((r) => expect(r.ok).toBe(true));
const files = async () =>
  (await (await fetch(calendar, { method: "REPORT", headers: { ...headers, depth: "1", "content-type": "application/xml" }, body: '<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"/></c:filter></c:calendar-query>' })).text());
const events = async () => (await admin.from("events").select("*").eq("created_by", ana.id).order("title")).data ?? [];
const sync = async () => {
  const r = await syncAccount(admin, accountId);
  expect(r.error).toBeUndefined();
  return r;
};

beforeAll(async () => {
  [ana, luis] = await Promise.all([newUser("Ana"), newUser("Luis")]);
  await link(ana, luis);
});
afterAll(() => cleanup(ana, luis));

beforeEach(async () => {
  await admin.from("calendar_accounts").delete().eq("user_id", ana.id);
  await admin.from("events").delete().in("created_by", [ana.id, luis.id]);
  calendar = `${server}/ana/${crypto.randomUUID()}/`;
  const made = await fetch(calendar, {
    method: "MKCALENDAR", headers: { ...headers, "content-type": "application/xml" },
    body: '<c:mkcalendar xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:set><d:prop><d:displayname>Casa</d:displayname></d:prop></d:set></c:mkcalendar>',
  });
  expect(made.status).toBe(201);
  const { data: account } = await admin.from("calendar_accounts")
    .insert({ user_id: ana.id, provider: "apple", label: "ana", calendar_id: calendar }).select("id").single();
  accountId = account?.id ?? "";
  await admin.from("calendar_credentials").insert({ account_id: accountId, ciphertext: encryptSecret(login, accountId) });
});

describe("credenciales", () => {
  it("cifrado autenticado y ligado a la cuenta", () => {
    const text = encryptSecret({ a: 1 }, "x");
    expect(text).not.toContain('"a"');
    expect(decryptSecret(text, "x")).toEqual({ a: 1 });
    expect(() => decryptSecret(text, "y")).toThrow();
  });
});

describe("CalDAV", () => {
  it("descubre los calendarios", async () => {
    const list = await new AppleProvider(login, "").listCalendars();
    expect(list.some((c) => c.id === calendar && c.name === "Casa")).toBe(true);
  });

  it("importa, envía, y una segunda pasada no hace nada", async () => {
    await put("fuera", createICS("fuera", data()));
    await ana.db.from("events").insert({ title: "Cena", starts_at: "2027-04-01T19:00:00Z", ends_at: "2027-04-01T21:00:00Z" });
    expect(await sync()).toMatchObject({ imported: 1, exported: 1 });
    expect((await events()).map((e) => e.title)).toEqual(["Cena", "Dentista"]);
    expect(await files()).toContain("SUMMARY:Cena");
    expect(await sync()).toMatchObject({ imported: 0, exported: 0, conflicts: 0 });
  });

  it("propaga ediciones y borrados en los dos sentidos, conservando lo que no conoce", async () => {
    const original = createICS("x", data()).replace("END:VEVENT", "ATTENDEE:mailto:otra@example.com\r\nEND:VEVENT");
    await put("x", original);
    await put("y", createICS("y", data({ title: "Yoga" })));
    await sync();
    await ana.db.from("events").update({ title: "Dentista (cambiado)" }).eq("title", "Dentista");
    await put("y", createICS("y", data({ title: "Yoga suave" })));
    expect(await sync()).toMatchObject({ imported: 1, exported: 1, conflicts: 0 });
    expect(await files()).toMatch(/Dentista \(cambiado\)/);
    expect(await files()).toContain("otra@example.com");
    expect((await events()).map((e) => e.title)).toContain("Yoga suave");

    await ana.db.from("events").delete().eq("title", "Dentista (cambiado)");
    await fetch(`${calendar}y.ics`, { method: "DELETE", headers });
    await sync();
    expect(await events()).toEqual([]);
    expect(await files()).not.toContain("Dentista");
  });

  it("conflicto: gana lo último y queda registrado", async () => {
    await put("x", createICS("x", data()));
    await sync();
    await ana.db.from("events").update({ title: "Versión Rumbo" }).eq("title", "Dentista");
    await put("x", createICS("x", data({ title: "Versión externa" }), new Date(Date.now() + 60_000)));
    expect(await sync()).toMatchObject({ conflicts: 1 });
    expect((await events())[0].title).toBe("Versión externa");

    await put("x", createICS("x", data({ title: "Externa vieja" }), new Date(Date.now() - 3_600_000)));
    await ana.db.from("events").update({ title: "Rumbo nueva" }).eq("title", "Versión externa");
    expect(await sync()).toMatchObject({ conflicts: 1 });
    expect(await files()).toContain("Rumbo nueva");
    const { data: log } = await ana.db.from("sync_log").select("kind").eq("kind", "conflict");
    expect(log).toHaveLength(2);
    expect((await luis.db.from("sync_log").select("*")).data).toEqual([]);
  });

  it("series: excepciones como eventos sueltos, sin reenvíos en bucle", async () => {
    const master = createICS("s", data({ title: "Clase", rrule: "FREQ=WEEKLY;COUNT=4" }));
    const exception = createICS("s", data({ title: "Clase movida", starts_at: "2027-03-09T15:00:00.000Z", ends_at: "2027-03-09T16:00:00.000Z" }));
    const vevent = exception.slice(exception.indexOf("BEGIN:VEVENT"), exception.indexOf("END:VCALENDAR")).replace("BEGIN:VEVENT", "BEGIN:VEVENT\r\nRECURRENCE-ID:20270309T090000Z");
    await put("s", master.replace("END:VCALENDAR", `${vevent}END:VCALENDAR`));
    await sync();
    const [clase, movida] = await events();
    expect(new Date(clase.exdates[0]).toISOString()).toBe("2027-03-09T09:00:00.000Z");
    expect(movida.title).toBe("Clase movida");
    expect(await sync()).toMatchObject({ imported: 0, exported: 0 });
    await ana.db.from("events").update({ title: "Clase de cocina" }).eq("id", clase.id);
    await sync();
    const text = await files();
    expect(text).toContain("Clase movida");
    expect(text).toContain("Clase de cocina");
    expect(await sync()).toMatchObject({ imported: 0, exported: 0 });
  });

  it("lo compartido de la pareja llega; si lo hace personal, se retira; lo personal no sale nunca", async () => {
    await luis.db.from("events").insert([
      { title: "Visita obra", visibility: "shared", starts_at: "2027-05-01T10:00:00Z", ends_at: "2027-05-01T11:00:00Z" },
      { title: "Regalo sorpresa", visibility: "personal", starts_at: "2027-05-02T10:00:00Z", ends_at: "2027-05-02T11:00:00Z" },
    ]);
    await sync();
    expect(await files()).toContain("Visita obra");
    expect(await files()).not.toContain("Regalo");
    await luis.db.from("events").update({ visibility: "personal" }).eq("title", "Visita obra");
    await sync();
    expect(await files()).not.toContain("Visita obra");
  });

  it("si el servidor falla no se borra nada en Rumbo", async () => {
    await put("x", createICS("x", data()));
    await sync();
    await admin.from("calendar_accounts").update({ calendar_id: `${server}/ana/no-existe/` }).eq("id", accountId);
    const r = await syncAccount(admin, accountId);
    expect(r.status).not.toBe("ok");
    expect(await events()).toHaveLength(1);
  });
});

describe("recurrentes", () => {
  it("crea cada cargo una vez y no resucita los borrados", async () => {
    await ana.db.from("recurring").insert({ name: "Gimnasio", amount: 30, start_date: "2027-01-10", materialized_until: "2027-01-01" });
    await createRecurring(admin, "2027-02-15");
    await createRecurring(admin, "2027-02-15");
    const list = async () => (await ana.db.from("transactions").select("date").eq("description", "Gimnasio").order("date")).data?.map((t) => t.date);
    expect(await list()).toEqual(["2027-01-10", "2027-02-10"]);
    await ana.db.from("transactions").delete().eq("date", "2027-01-10");
    await createRecurring(admin, "2027-02-16");
    expect(await list()).toEqual(["2027-02-10"]);
  });
});
