"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/shared/controls";
import { Field } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/lib/data/session";
import { VAPID_PUBLIC_KEY } from "@/lib/env";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { savePushSubscription, sendTestPush } from "./push-actions";
import { SettingsCard } from "./settings-view";

type Settings = Tables<"notification_settings">;
const SETTINGS_KEY = ["notification-settings"];
const DEVICE_KEY = ["push-device"];

const TOPICS: { key: "tasks" | "wedding_payments" | "house_payments" | "recurring"; label: string; hint: string }[] = [
  { key: "tasks", label: "Tareas", hint: "Con la antelación que elijas en cada una" },
  { key: "wedding_payments", label: "Pagos de la boda", hint: "Con la antelación de cada pago" },
  { key: "house_payments", label: "Pagos de la casa", hint: "Con la antelación general" },
  { key: "recurring", label: "Recibos y suscripciones", hint: "Con la antelación general" },
];

type Device = "unsupported" | "install" | "denied" | "off" | "on";

async function deviceState(): Promise<Device> {
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // En iOS la API sólo existe con la app añadida a la pantalla de inicio.
  if (ios && !standalone) return "install";
  if (!("PushManager" in window) || !("serviceWorker" in navigator) || !VAPID_PUBLIC_KEY) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ? "on" : "off";
}

const DEVICE_TEXT: Record<Device, string> = {
  unsupported: "Este navegador no puede recibir avisos.",
  install: "En iPhone y iPad, primero añade Rumbo a la pantalla de inicio: botón Compartir y «Añadir a pantalla de inicio».",
  denied: "Has bloqueado los avisos. Actívalos en los ajustes del navegador para este sitio.",
  off: "Actívalos en cada dispositivo donde quieras recibirlos.",
  on: "Este dispositivo recibe avisos.",
};

export function NotificationSettings() {
  const { userId } = useSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data: device = "off" } = useQuery({ queryKey: DEVICE_KEY, queryFn: deviceState, staleTime: 0, networkMode: "always" });
  const { data: settings } = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => {
      const { data, error } = await getBrowserClient().from("notification_settings").select("*").single();
      if (error) throw new Error(error.message);
      return data;
    },
  });

  const enable = async () => {
    // Hay que pedir permiso directamente en el toque: iOS lo exige.
    if ((await Notification.requestPermission()) !== "granted") return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_PUBLIC_KEY });
    const { ok } = await savePushSubscription(subscription.toJSON());
    if (!ok) {
      await subscription.unsubscribe();
      throw new Error("no guardada");
    }
    toast.success("Avisos activados");
  };
  const disable = async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await getBrowserClient().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
    await subscription.unsubscribe();
    toast.success("Avisos desactivados en este dispositivo");
  };
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    await job().catch(() => toast.error("No se han podido cambiar los avisos", { description: "Comprueba la conexión." }));
    await qc.invalidateQueries({ queryKey: DEVICE_KEY });
    setBusy(false);
  };
  const save = async (patch: Partial<Settings>) => {
    const previous = settings;
    qc.setQueryData<Settings>(SETTINGS_KEY, (s) => (s ? { ...s, ...patch } : s));
    const { error } = await getBrowserClient().from("notification_settings").update(patch).eq("user_id", userId);
    if (error) {
      qc.setQueryData(SETTINGS_KEY, previous);
      toast.error("No se ha podido guardar el ajuste", { description: "Comprueba la conexión." });
    }
  };

  return (
    <SettingsCard title="Avisos" description={DEVICE_TEXT[device]}>
      {device === "off" ? (
        <Button className="w-fit" disabled={busy} onClick={() => void run(enable)}>
          <BellRing aria-hidden /> Activar avisos
        </Button>
      ) : null}
      {device === "on" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!(await sendTestPush()).ok) throw new Error("no entregado");
                toast.success("Aviso de prueba enviado");
              })
            }
          >
            Enviar prueba
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => void run(disable)}>
            Desactivar aquí
          </Button>
        </div>
      ) : null}
      {settings ? (
        <>
          <ul className="divide-y">
            {TOPICS.map(({ key, label, hint }) => (
              <li key={key}>
                <label className="flex min-h-13 items-center justify-between gap-3 py-2">
                  <span>
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <Switch checked={settings[key]} onCheckedChange={(v) => void save({ [key]: v })} />
                </label>
              </li>
            ))}
          </ul>
          <Field label="Antelación general">
            {(a) => (
              <OptionSelect
                {...a}
                value={String(settings.lead_days) as "0" | "1" | "3" | "7" | "14"}
                onChange={(v) => void save({ lead_days: Number(v) })}
                options={{ "0": "El mismo día", "1": "1 día antes", "3": "3 días antes", "7": "7 días antes", "14": "14 días antes" }}
              />
            )}
          </Field>
        </>
      ) : null}
    </SettingsCard>
  );
}
