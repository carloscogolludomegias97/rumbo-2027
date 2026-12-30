import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";
import { AppleProvider, type AppleCredentials } from "./caldav";
import { decryptSecret } from "./crypto";
import { GoogleProvider, type GoogleCredentials } from "./google";
import { ReadOnlyError, ReauthError, StaleError, type CalendarProvider, type EventData, type RemoteEvent } from "./types";

type Account = Tables<"calendar_accounts">;
type EventRow = Tables<"events">;
type Link = Tables<"event_links">;

export interface SyncSummary {
  status: "ok" | "busy" | "error" | "reauth";
  imported: number;
  exported: number;
  conflicts: number;
  error?: string;
}

const STALE_LOCK_MS = 5 * 60_000;
const PUSH_PAST_DAYS = 30;
const PAGE = 1000;

export async function loadProvider(admin: AdminClient, account: Account): Promise<CalendarProvider> {
  const { data } = await admin.from("calendar_credentials").select("ciphertext").eq("account_id", account.id).maybeSingle();
  if (!data) throw new ReauthError("Faltan las credenciales. Vuelve a conectar la cuenta.");
  const secret = decryptSecret(data.ciphertext, account.id);
  return account.provider === "google"
    ? new GoogleProvider(secret as GoogleCredentials, account.calendar_id)
    : new AppleProvider(secret as AppleCredentials, account.calendar_id);
}

/** Sincroniza una cuenta. Gana la última modificación y cada conflicto queda registrado. */
export async function syncAccount(
  admin: AdminClient,
  accountId: string,
  options: { deadline?: number; provider?: CalendarProvider } = {},
): Promise<SyncSummary> {
  const now = Date.now();
  const { data: account } = await admin
    .from("calendar_accounts")
    .update({ status: "syncing", sync_started_at: new Date(now).toISOString() })
    .eq("id", accountId)
    .or(`status.neq.syncing,sync_started_at.lt.${new Date(now - STALE_LOCK_MS).toISOString()}`)
    .select()
    .maybeSingle();
  if (!account) return { status: "busy", imported: 0, exported: 0, conflicts: 0 };

  const run = new SyncRun(admin, account, options.deadline ?? now + 45_000);
  try {
    await run.execute(options.provider ?? (await loadProvider(admin, account)));
    return { status: "ok", ...run.counts };
  } catch (error) {
    const reauth = error instanceof ReauthError;
    const message = error instanceof Error ? error.message : "Error desconocido";
    await run.log("error", null, message);
    await admin.from("calendar_accounts").update({ status: reauth ? "reauth" : "error", last_error: message }).eq("id", account.id);
    return { status: reauth ? "reauth" : "error", ...run.counts, error: message };
  }
}

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}

const toData = (e: EventRow): EventData => ({
  title: e.title, description: e.description, location: e.location, starts_at: new Date(e.starts_at).toISOString(),
  ends_at: new Date(e.ends_at).toISOString(), all_day: e.all_day, rrule: e.rrule, exdates: e.exdates,
});

const sameInstant = (a: string) => (b: string) => new Date(a).getTime() === new Date(b).getTime();

class SyncRun {
  counts = { imported: 0, exported: 0, conflicts: 0 };
  private links = new Map<string, Link>();
  private householdId = "";

  constructor(
    private readonly admin: AdminClient,
    private readonly account: Account,
    private readonly deadline: number,
  ) {}

  async execute(provider: CalendarProvider) {
    const { admin, account } = this;
    this.householdId = must(
      await admin.from("household_members").select("household_id").eq("user_id", account.user_id).single(),
    ).household_id;
    await this.loadLinks();
    await this.sendDeletions(provider);
    const { events, nextToken } = await provider.pull(account.sync_token, this.linkList());
    // Maestros antes que sus excepciones.
    events.sort((a, b) => Number(Boolean(a.exceptionOf)) - Number(Boolean(b.exceptionOf)));
    for (const remote of events) await this.receive(remote);
    // El token se guarda al terminar de aplicar: si algo falla, se relee lo mismo.
    if (nextToken) must(await admin.from("calendar_accounts").update({ sync_token: nextToken }).eq("id", account.id).select("id"));
    const complete = await this.push(provider);
    const { imported, exported, conflicts } = this.counts;
    if (imported + exported + conflicts > 0) {
      await this.log("summary", null, `${imported} recibidos, ${exported} enviados${complete ? "" : "; queda parte para la próxima"}`);
    }
    await admin.from("sync_log").delete().eq("account_id", account.id).lt("created_at", new Date(Date.now() - 60 * 86_400_000).toISOString());
    must(
      await admin
        .from("calendar_accounts")
        .update({ status: "ok", last_error: null, last_synced_at: new Date().toISOString() })
        .eq("id", account.id)
        .select("id"),
    );
  }

  log(kind: "conflict" | "error" | "summary", title: string | null, detail: string) {
    return this.admin.from("sync_log").insert({ account_id: this.account.id, kind, event_title: title, detail });
  }

  private linkList() {
    return [...this.links.values()].map((l) => ({ externalId: l.external_id, etag: l.etag }));
  }

  private async loadLinks() {
    for (let i = 0; ; i += PAGE) {
      const rows = must(
        await this.admin.from("event_links").select("*").eq("account_id", this.account.id).order("event_id").range(i, i + PAGE - 1),
      );
      for (const l of rows) this.links.set(l.external_id, l);
      if (rows.length < PAGE) return;
    }
  }

  private async sendDeletions(provider: CalendarProvider) {
    const rows = must(await this.admin.from("event_deletions").select("*").eq("account_id", this.account.id).limit(200));
    for (const d of rows) {
      await provider.remove({ externalId: d.external_id, etag: d.etag });
      await this.admin.from("event_deletions").delete().eq("account_id", this.account.id).eq("external_id", d.external_id);
      this.counts.exported++;
    }
  }

  private async event(id: string) {
    return must(await this.admin.from("events").select("*").eq("id", id).maybeSingle()) as EventRow | null;
  }

  private async saveLink(externalId: string, eventId: string, etag: string | null, version: string) {
    const link: Link = { account_id: this.account.id, event_id: eventId, external_id: externalId, etag, local_version: version };
    must(await this.admin.from("event_links").upsert(link, { onConflict: "account_id,event_id" }).select("event_id"));
    this.links.set(externalId, link);
  }

  private async dropLink(link: Link) {
    await this.admin.from("event_links").delete().eq("account_id", link.account_id).eq("event_id", link.event_id);
    this.links.delete(link.external_id);
  }

  private async receive(remote: RemoteEvent) {
    if (remote.exceptionOf) await this.excludeFromMaster(remote.exceptionOf.externalId, remote.exceptionOf.originalStart);
    const link = this.links.get(remote.externalId);
    if (!link) {
      if (remote.data) await this.importNew(remote, remote.data);
      return;
    }
    // Es el eco de lo que enviamos nosotros.
    if (remote.data && remote.etag !== null && remote.etag === link.etag) return;
    const local = await this.event(link.event_id);
    if (!local) return this.dropLink(link);
    const dirty = local.updated_at !== link.local_version;

    if (!remote.data) {
      await this.dropLink(link);
      if (dirty) {
        this.counts.conflicts++;
        await this.log("conflict", local.title, "Se borró fuera, pero se había editado en Rumbo: se conserva y se vuelve a enviar.");
        return;
      }
      // Compartido por la pareja: que yo lo borre de mi calendario no debe borrárselo.
      if (local.created_by !== this.account.user_id) {
        await this.log("conflict", local.title, "Lo borraste en tu calendario, pero es de tu pareja: sigue en Rumbo.");
        return;
      }
      must(await this.admin.from("events").delete().eq("id", local.id).select("id"));
      this.counts.imported++;
      return;
    }

    if (dirty) {
      this.counts.conflicts++;
      const localWins = !remote.updatedAt || new Date(local.updated_at) > remote.updatedAt;
      await this.log(
        "conflict", local.title,
        localWins ? "Editado en los dos sitios: se queda la versión de Rumbo, más reciente." : "Editado en los dos sitios: se queda la versión del calendario externo, más reciente.",
      );
      if (localWins) return this.saveLink(remote.externalId, local.id, remote.etag, link.local_version);
    }
    // Las fechas que excluimos por excepciones sueltas no vienen en el maestro.
    const exdates = remote.data.rrule ? this.keepExceptionDates(local, remote.data.exdates) : [];
    const saved = must(
      await this.admin.from("events").update({ ...remote.data, exdates }).eq("id", local.id).select("updated_at").single(),
    );
    await this.saveLink(remote.externalId, local.id, remote.etag, saved.updated_at);
    this.counts.imported++;
  }

  private keepExceptionDates(local: EventRow, incoming: string[]) {
    const master = [...this.links.values()].find((l) => l.event_id === local.id)?.external_id;
    if (!master) return incoming;
    const own = local.exdates.filter((d) => {
      const iso = new Date(d).toISOString();
      return (
        this.links.has(`${master}#${iso}`) ||
        this.links.has(`${master}_${iso.replace(/[-:]|\.\d{3}/g, "")}`) ||
        (local.all_day && [...this.links.keys()].some((k) => k.startsWith(`${master}_`) && k.length === master.length + 9))
      );
    });
    return [...incoming, ...own.filter((d) => !incoming.some(sameInstant(d)))];
  }

  private async excludeFromMaster(masterId: string, originalStart: string) {
    const link = this.links.get(masterId);
    const master = link ? await this.event(link.event_id) : null;
    if (!link || !master || master.exdates.some(sameInstant(originalStart))) return;
    const dirty = master.updated_at !== link.local_version;
    const saved = must(
      await this.admin
        .from("events").update({ exdates: [...master.exdates, originalStart] }).eq("id", master.id).select("updated_at").single(),
    );
    // No es un cambio de la persona: no debe reenviarse.
    if (!dirty) await this.saveLink(masterId, master.id, link.etag, saved.updated_at);
  }

  private async importNew(remote: RemoteEvent, data: EventData) {
    // ¿Es uno nuestro cuyo enlace no llegó a guardarse?
    const own = /([0-9a-f]{8})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{12})(\.ics)?$/i.exec(remote.externalId);
    if (own) {
      const local = await this.event(own.slice(1, 6).join("-").toLowerCase());
      if (local && this.visible(local)) return this.saveLink(remote.externalId, local.id, remote.etag, local.updated_at);
    }
    const row = must(
      await this.admin
        .from("events")
        .insert({
          ...data,
          household_id: this.householdId,
          created_by: this.account.user_id,
          visibility: this.account.default_visibility,
          assignee_id: this.account.default_visibility === "personal" ? this.account.user_id : null,
          origin_account_id: this.account.id,
        })
        .select("id, updated_at")
        .single(),
    );
    await this.saveLink(remote.externalId, row.id, remote.etag, row.updated_at);
    this.counts.imported++;
  }

  /** ¿Puede esta persona ver el evento? El cliente admin salta RLS, así que se comprueba aquí. */
  private visible(e: EventRow) {
    return e.created_by === this.account.user_id || (e.visibility === "shared" && e.household_id === this.householdId);
  }

  private belongsInCalendar(e: EventRow) {
    if (!this.visible(e)) return false;
    if (e.created_by !== this.account.user_id) return this.account.push_shared;
    // Lo importado de otra cuenta mía no se copia: ya lo veo allí.
    return e.origin_account_id === null || e.origin_account_id === this.account.id;
  }

  /** Devuelve false si se agota el tiempo; lo pendiente sale en la próxima pasada. */
  private async push(provider: CalendarProvider): Promise<boolean> {
    const byEvent = new Map([...this.links.values()].map((l) => [l.event_id, l]));
    const seen = new Set<string>();
    const recent = new Date(Date.now() - PUSH_PAST_DAYS * 86_400_000);
    for (let i = 0; ; i += PAGE) {
      const rows = must(
        await this.admin.from("events").select("*").eq("household_id", this.householdId).order("id").range(i, i + PAGE - 1),
      );
      for (const e of rows) {
        const link = byEvent.get(e.id);
        if (!this.belongsInCalendar(e)) continue;
        seen.add(e.id);
        if (link ? e.updated_at === link.local_version : !e.rrule && new Date(e.ends_at) < recent) continue;
        if (Date.now() > this.deadline) return false;
        try {
          const saved = link
            ? await provider.update({ externalId: link.external_id, etag: link.etag }, toData(e), this.linkList())
            : await provider.create(e.id, toData(e));
          await this.saveLink(saved.externalId, e.id, saved.etag, e.updated_at);
          await this.refreshSiblings(saved.externalId, saved.etag);
          this.counts.exported++;
        } catch (error) {
          if (error instanceof ReadOnlyError && link) {
            // No se puede cambiar fuera: se da por visto para no reintentar siempre.
            await this.saveLink(link.external_id, e.id, link.etag, e.updated_at);
            await this.log("error", e.title, `${error.message}. El cambio se queda solo en Rumbo.`);
          } else if (!(error instanceof StaleError)) throw error;
        }
      }
      if (rows.length < PAGE) break;
    }
    // Dejaron de ser visibles para mí (la pareja lo hizo personal, o desactivé lo compartido).
    for (const link of byEvent.values()) {
      if (seen.has(link.event_id) || !this.links.has(link.external_id)) continue;
      const e = await this.event(link.event_id);
      if (!e || this.belongsInCalendar(e)) continue;
      if (Date.now() > this.deadline) return false;
      await provider.remove({ externalId: link.external_id, etag: link.etag });
      await this.dropLink(link);
      this.counts.exported++;
    }
    return true;
  }

  /** En CalDAV la serie y sus excepciones comparten archivo, y por tanto etag. */
  private async refreshSiblings(externalId: string, etag: string | null) {
    if (this.account.provider !== "apple") return;
    const href = externalId.split("#")[0];
    for (const l of [...this.links.values()]) {
      if (l.external_id.split("#")[0] === href && l.etag !== etag) await this.saveLink(l.external_id, l.event_id, etag, l.local_version);
    }
  }
}
