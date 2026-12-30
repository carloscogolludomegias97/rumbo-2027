"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarSync, CircleAlert, CircleCheck, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { toast } from "sonner";
import { VisibilityToggle } from "@/components/shared/controls";
import { ConfirmDelete, Field, FormDrawer } from "@/components/shared/form-drawer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { tableKey } from "@/lib/data/engine";
import { useSession } from "@/lib/data/session";
import { formatDate, formatTime, toDateStr } from "@/lib/dates";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { FeedSettings } from "./feed-settings";
import { changeCalendar, connectApple, disconnectAccount, listCalendars, syncNow } from "./integration-actions";
import { SettingsCard } from "./settings-view";

type Account = Tables<"calendar_accounts">;
const ACCOUNTS_KEY = ["calendar-accounts"];
const LOG_KEY = ["sync-log"];

const GOOGLE_RESULT: Record<string, string> = {
  conectado: "Google Calendar conectado. Pulsa «Sincronizar» para traer tus eventos.",
  cancelado: "Has cancelado la conexión con Google.",
  permisos: "Falta el permiso de calendario. Vuelve a conectar y acepta todas las casillas.",
  "sin-configurar": "Google Calendar no está configurado en el servidor (GOOGLE_CLIENT_ID).",
  error: "No se ha podido conectar con Google. Inténtalo de nuevo.",
};

const moment = (iso: string) => `${formatDate(toDateStr(new Date(iso)), "short")}, ${formatTime(new Date(iso))}`;

function useAccounts() {
  return useQuery({
    queryKey: ACCOUNTS_KEY,
    queryFn: async () => {
      const { data, error } = await getBrowserClient().from("calendar_accounts").select("*").order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function CalendarSettings() {
  const { data: accounts = [] } = useAccounts();
  const [apple, setApple] = useState(false);
  return (
    <SettingsCard
      title="Calendarios"
      description="Lo que cambies en Rumbo aparece en tu calendario, y al revés. Si algo se edita en los dos sitios, gana lo más reciente."
    >
      <Suspense>
        <GoogleNotice />
      </Suspense>
      {accounts.length > 0 ? (
        <ul className="divide-y">
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} onReconnectApple={() => setApple(true)} />
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {/* Navegación completa: la ruta redirige a Google. */}
        <a href="/api/integrations/google/start" className={buttonVariants({ variant: "outline" })}>
          <Plus aria-hidden /> Google Calendar
        </a>
        <Button variant="outline" onClick={() => setApple(true)}>
          <Plus aria-hidden /> Apple Calendar
        </Button>
      </div>
      {accounts.length > 0 ? <SyncLog accounts={accounts} /> : null}
      <FeedSettings />
      {apple ? <AppleForm onClose={() => setApple(false)} /> : null}
    </SettingsCard>
  );
}

function GoogleNotice() {
  const result = useSearchParams().get("google");
  const text = result ? GOOGLE_RESULT[result] : undefined;
  if (!text) return null;
  const ok = result === "conectado";
  return (
    <p role="status" className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-sm">
      {ok ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />}
      {text}
    </p>
  );
}

function AccountRow({ account, onReconnectApple }: { account: Account; onReconnectApple: () => void }) {
  const qc = useQueryClient();
  const { partner } = useSession();
  const [busy, startSync] = useTransition();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const google = account.provider === "google";
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ACCOUNTS_KEY }),
      qc.invalidateQueries({ queryKey: LOG_KEY }),
      qc.invalidateQueries({ queryKey: tableKey("events") }),
    ]);

  const sync = () =>
    startSync(async () => {
      const result = await syncNow(account.id).catch(() => null);
      await refresh();
      if (!result) return void toast.error("No hay conexión con el servidor");
      if (!result.ok) return void toast.error(result.error);
      const { status, imported, exported, conflicts, error } = result.summary;
      if (status === "busy") toast.info("Ya se está sincronizando");
      else if (status !== "ok") toast.error("No se ha podido sincronizar", { description: error });
      else {
        toast.success(imported + exported === 0 ? "Todo estaba al día" : `${imported} recibidos y ${exported} enviados`, {
          description: conflicts > 0 ? `${conflicts} resueltos por fecha de edición. Míralos en el registro.` : undefined,
        });
      }
    });
  const setting = async (patch: Partial<Pick<Account, "default_visibility" | "push_shared">>) => {
    const { error } = await getBrowserClient().from("calendar_accounts").update(patch).eq("id", account.id);
    if (error) toast.error("No se ha podido guardar el ajuste");
    await qc.invalidateQueries({ queryKey: ACCOUNTS_KEY });
  };
  const disconnect = async () => {
    const result = await disconnectAccount(account.id, true).catch(() => null);
    if (!result?.ok) return void toast.error("No se ha podido desconectar");
    await refresh();
    toast.success("Calendario desconectado");
  };

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <CalendarSync className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{google ? "Google" : "Apple"}: {account.calendar_name}</p>
          <p className="truncate text-sm text-muted-foreground">{account.label}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={sync} disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
          Sincronizar
        </Button>
      </div>
      <Status account={account} />
      {account.status === "reauth" ? (
        google ? (
          <a href="/api/integrations/google/start" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Volver a conectar</a>
        ) : (
          <button onClick={onReconnectApple} className="text-sm font-medium text-primary underline-offset-4 hover:underline">Volver a conectar</button>
        )
      ) : null}
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="mt-1 py-1 text-sm text-muted-foreground hover:text-foreground">
        {open ? "Ocultar opciones" : "Opciones"}
      </button>
      {open ? (
        <div className="mt-2 space-y-4 rounded-xl bg-secondary/60 p-3">
          <CalendarPicker account={account} onChanged={refresh} />
          <div>
            <p className="mb-1.5 text-sm font-medium">Los eventos que lleguen de aquí serán</p>
            <VisibilityToggle value={account.default_visibility} onChange={(v) => void setting({ default_visibility: v })} />
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            Añadir también los compartidos que cree {partner?.name ?? "tu pareja"}
            <Switch checked={account.push_shared} onCheckedChange={(v) => void setting({ push_shared: v })} />
          </label>
          <Button variant="destructive" size="sm" onClick={() => setLeaving(true)}>Desconectar</Button>
        </div>
      ) : null}
      <ConfirmDelete
        open={leaving}
        onOpenChange={setLeaving}
        target="esta conexión"
        detail="Los eventos importados desaparecen de Rumbo, pero no se toca nada en tu calendario."
        onConfirm={() => void disconnect()}
      />
    </li>
  );
}

function Status({ account }: { account: Account }) {
  if (account.status === "error" || account.status === "reauth") {
    return (
      <p className="mt-1.5 flex items-start gap-1.5 text-sm text-destructive">
        <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {account.last_error ?? "Ha fallado la última sincronización"}
      </p>
    );
  }
  return (
    <p className="nums mt-1.5 text-sm text-muted-foreground">
      {account.last_synced_at ? `Última sincronización: ${moment(account.last_synced_at)}` : "Aún no se ha sincronizado"}
    </p>
  );
}

function CalendarPicker({ account, onChanged }: { account: Account; onChanged: () => Promise<unknown> }) {
  const [busy, start] = useTransition();
  const { data, isPending } = useQuery({
    queryKey: ["external-calendars", account.id],
    queryFn: async () => {
      const result = await listCalendars(account.id);
      if (!result.ok) throw new Error(result.error);
      return result.calendars;
    },
    retry: false,
  });
  const options = data ?? [{ id: account.calendar_id, name: account.calendar_name }];
  const current = options.find((o) => o.id === account.calendar_id) ?? options.find((o) => o.name === account.calendar_name);
  return (
    <Field label="Calendario" hint="Al cambiarlo se retiran de Rumbo los eventos importados del anterior.">
      {(a) => (
        <Select
          value={current?.id}
          disabled={isPending || busy}
          onValueChange={(id) =>
            start(async () => {
              const result = await changeCalendar(account.id, id);
              if (!result.ok) toast.error(result.error);
              else toast.success("Calendario cambiado");
              await onChanged();
            })
          }
        >
          <SelectTrigger className="w-full" {...a}>
            <SelectValue placeholder={account.calendar_name} />
          </SelectTrigger>
          <SelectContent>
            {options.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

function SyncLog({ accounts }: { accounts: Account[] }) {
  const { data = [] } = useQuery({
    queryKey: LOG_KEY,
    queryFn: async () => {
      const { data: rows, error } = await getBrowserClient().from("sync_log").select("*").order("created_at", { ascending: false }).limit(30);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  if (data.length === 0) return null;
  const name = (id: string) => (accounts.find((a) => a.id === id)?.provider === "google" ? "Google" : "Apple");
  return (
    <details className="text-sm">
      <summary className="w-fit cursor-pointer py-1 text-muted-foreground hover:text-foreground">Registro de sincronización</summary>
      <ul className="mt-2 max-h-72 space-y-2.5 overflow-y-auto pr-1">
        {data.map((l) => (
          <li key={l.id}>
            <p className="nums text-xs text-muted-foreground">{name(l.account_id)}, {moment(l.created_at)}</p>
            <p>{l.event_title ? <strong className="font-medium">{l.event_title}: </strong> : null}{l.detail}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function AppleForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();
  const submit = () => {
    if (busy) return;
    start(async () => {
      const result = await connectApple({ username: username.trim(), password }).catch(() => null);
      if (!result?.ok) return setError(result?.error ?? "No hay conexión con el servidor");
      await qc.invalidateQueries({ queryKey: ACCOUNTS_KEY });
      toast.success("Apple Calendar conectado", { description: "Elige el calendario en Opciones y pulsa «Sincronizar»." });
      onClose();
    });
  };
  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title="Conectar Apple Calendar"
      description="Apple pide una contraseña de aplicación, distinta de la de tu Apple ID."
      submitLabel={busy ? "Comprobando…" : "Conectar"}
      onSubmit={submit}
    >
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Entra en <a href="https://account.apple.com" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">account.apple.com</a>.</li>
        <li>Abre «Inicio de sesión y seguridad» y luego «Contraseñas de apps».</li>
        <li>Crea una llamada «Rumbo» y pégala aquí. Puedes revocarla cuando quieras.</li>
      </ol>
      <Field label="Correo del Apple ID">
        {(a) => <Input {...a} type="email" autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} />}
      </Field>
      <Field label="Contraseña de aplicación" error={error} hint="Se guarda cifrada en el servidor.">
        {(a) => <Input {...a} type="password" autoComplete="off" placeholder="xxxx-xxxx-xxxx-xxxx" value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
    </FormDrawer>
  );
}
