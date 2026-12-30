import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, cleanup, householdOf, link, newUser, type TestUser } from "./helpers";

let ana: TestUser, luis: TestUser, eva: TestUser;
const ids = async (u: TestUser) => ((await u.db.from("tasks").select("title")).data ?? []).map((t) => t.title).sort();

beforeAll(async () => {
  [ana, luis, eva] = await Promise.all([newUser("Ana"), newUser("Luis"), newUser("Eva")]);
  await luis.db.from("transactions").insert({ amount: 10, date: "2027-01-01", description: "De Luis antes", category_id: (await luis.db.from("categories").select("id").eq("name", "Salud").single()).data?.id });
  await link(ana, luis);
});
afterAll(() => cleanup(ana, luis, eva));

describe("RLS personal / compartido", () => {
  it("la pareja ve lo compartido y nunca lo personal; un tercero no ve nada", async () => {
    await ana.db.from("tasks").insert([{ title: "A personal", visibility: "personal" }, { title: "A compartida", visibility: "shared" }]);
    expect(await ids(ana)).toEqual(["A compartida", "A personal"]);
    expect(await ids(luis)).toEqual(["A compartida"]);
    expect(await ids(eva)).toEqual([]);
  });
  it("la pareja edita lo compartido, pero no lo hace personal ni cambia su autor u hogar", async () => {
    const edit = await luis.db.from("tasks").update({ notes: "ok" }).eq("title", "A compartida").select();
    expect(edit.data).toHaveLength(1);
    expect((await luis.db.from("tasks").update({ visibility: "personal" }).eq("title", "A compartida").select()).error).not.toBeNull();
    await luis.db.from("tasks").update({ created_by: luis.id, household_id: await householdOf(eva) }).eq("title", "A compartida");
    const { data } = await ana.db.from("tasks").select("created_by").eq("title", "A compartida").single();
    expect(data?.created_by).toBe(ana.id);
  });
  it("no se puede tocar lo personal ajeno ni suplantar", async () => {
    expect((await luis.db.from("tasks").delete().eq("title", "A personal").select()).data).toEqual([]);
    expect((await luis.db.from("tasks").insert({ title: "x", created_by: ana.id })).error).not.toBeNull();
    expect((await eva.db.from("tasks").insert({ title: "x", household_id: await householdOf(ana), visibility: "shared" })).error).not.toBeNull();
  });
  it("credenciales, enlaces y registro de avisos no son accesibles desde el cliente", async () => {
    for (const t of ["calendar_credentials", "event_links", "event_deletions", "notification_log"] as const) {
      expect((await ana.db.from(t).select("*")).error, t).not.toBeNull();
    }
    expect((await ana.db.from("push_subscriptions").insert({ user_id: ana.id, endpoint: "http://10.0.0.1", p256dh: "x", auth: "x" })).error).not.toBeNull();
    expect((await ana.db.from("calendar_accounts").insert({ user_id: ana.id, provider: "google", label: "x", calendar_id: "x" })).error).not.toBeNull();
  });
  it("nadie se cuela en un hogar cambiando su fila de miembro", async () => {
    const target = await householdOf(ana);
    await eva.db.from("household_members").update({ household_id: target } as never).eq("user_id", eva.id);
    expect(await householdOf(eva)).not.toBe(target);
    expect((await eva.db.from("household_members").update({ monthly_income: 1500 }).eq("user_id", eva.id).select()).data?.[0].monthly_income).toBe(1500);
    await luis.db.from("household_members").update({ monthly_income: 1 }).eq("user_id", ana.id);
    expect((await ana.db.from("household_members").select("monthly_income").eq("user_id", ana.id).single()).data?.monthly_income).toBe(0);
  });
  it("justificantes: sólo la carpeta del hogar", async () => {
    const path = `${await householdOf(ana)}/prueba.pdf`;
    const file = new Blob(["%PDF"], { type: "application/pdf" });
    expect((await ana.db.storage.from("receipts").upload(path, file)).error).toBeNull();
    expect((await luis.db.storage.from("receipts").download(path)).error).toBeNull();
    expect((await eva.db.storage.from("receipts").download(path)).error).not.toBeNull();
    expect((await eva.db.storage.from("receipts").upload(path.replace("prueba", "otro"), file)).error).not.toBeNull();
    await ana.db.storage.from("receipts").remove([path]);
  });
});

describe("vinculación", () => {
  it("al vincular se conservan los datos y se reasigna la categoría por nombre", async () => {
    const { data } = await luis.db.from("transactions").select("description, household_id, categories(name, household_id)").single();
    const home = await householdOf(ana);
    expect(data).toMatchObject({ description: "De Luis antes", household_id: home, categories: { name: "Salud", household_id: home } });
  });
  it("el hogar es de dos y las funciones internas no se pueden llamar", async () => {
    expect((await ana.db.rpc("create_invite")).error?.message).toBe("HOUSEHOLD_FULL");
    expect((await eva.db.rpc("accept_invite", { invite_code: "AAAAAAAAAA" })).error?.message).toBe("INVITE_INVALID");
    expect((await eva.db.rpc("move_rows" as never)).error).not.toBeNull();
  });
  it("al desvincularse cada cual se lleva lo personal y lo compartido se queda", async () => {
    await luis.db.from("tasks").insert([{ title: "L personal", visibility: "personal" }, { title: "L compartida", visibility: "shared" }]);
    expect((await luis.db.rpc("leave_household")).error).toBeNull();
    expect(await ids(ana)).toContain("L compartida");
    expect(await ids(ana)).not.toContain("L personal");
    expect(await ids(luis)).toContain("L personal");
    expect((await luis.db.from("tasks").select("title").eq("title", "A compartida")).data).toEqual([]);
    // La fila sigue siendo suya aunque el hogar ya no lo sea.
    expect((await admin.from("tasks").select("household_id").eq("title", "L compartida").eq("created_by", luis.id).single()).data?.household_id).toBe(await householdOf(ana));
  });
});
