"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Segmented } from "@/components/shared/controls";
import { Field } from "@/components/shared/form-drawer";
import { PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePendingCount } from "@/lib/data/provider";
import { SESSION_KEY, useSession } from "@/lib/data/session";
import { clearLocalData } from "@/lib/data/store";
import { hardNavigate } from "@/lib/hard-navigate";
import { getBrowserClient } from "@/lib/supabase/client";
import { CalendarSettings } from "./calendar-settings";
import { CoupleSettings } from "./couple-settings";
import { NotificationSettings } from "./notification-settings";

export function SettingsView() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-4">
          <CoupleSettings />
          <CalendarSettings />
        </div>
        <div className="grid gap-4">
          <NotificationSettings />
          <ProfileSettings />
          <AppearanceSettings />
        </div>
      </div>
    </>
  );
}

export function SettingsCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card className="gap-4 px-4 sm:px-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </Card>
  );
}

function ProfileSettings() {
  const { me, email, userId } = useSession();
  const qc = useQueryClient();
  const pending = usePendingCount();
  const [name, setName] = useState(me.name);
  const [error, setError] = useState<string>();

  const save = async () => {
    const value = name.trim();
    if (!value || value.length > 60) return setError("Escribe un nombre de hasta 60 letras");
    setError(undefined);
    const { error: failed } = await getBrowserClient().from("profiles").update({ display_name: value }).eq("id", userId);
    if (failed) return toast.error("No se ha podido guardar el nombre", { description: "Comprueba la conexión." });
    await qc.invalidateQueries({ queryKey: SESSION_KEY });
    toast.success("Nombre guardado");
  };

  const signOut = async () => {
    if (pending > 0 && !window.confirm("Hay cambios sin enviar y se perderán al cerrar sesión. ¿Cerrar de todos modos?")) return;
    const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
    // El siguiente que use el dispositivo no debe recibir estos avisos.
    const subscription = await registration?.pushManager?.getSubscription().catch(() => null);
    if (subscription) {
      await getBrowserClient().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
      await subscription.unsubscribe().catch(() => false);
    }
    await getBrowserClient().auth.signOut({ scope: "local" });
    await clearLocalData().catch(() => undefined);
    hardNavigate("/login");
  };

  return (
    <SettingsCard title="Tu cuenta" description={email}>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="Nombre" error={error} className="flex-1">
          {(a) => <Input {...a} value={name} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Button type="submit" variant="secondary" disabled={name.trim() === me.name}>
          Guardar
        </Button>
      </form>
      <Button variant="outline" className="w-fit" onClick={() => void signOut()}>
        <LogOut aria-hidden /> Cerrar sesión
      </Button>
    </SettingsCard>
  );
}

function AppearanceSettings() {
  const { theme = "system", setTheme } = useTheme();
  return (
    <SettingsCard title="Apariencia">
      <Segmented
        label="Tema"
        value={theme as "light" | "dark" | "system"}
        onChange={setTheme}
        options={[
          { value: "light", label: "Claro", icon: Sun },
          { value: "dark", label: "Oscuro", icon: Moon },
          { value: "system", label: "Sistema", icon: Monitor },
        ]}
      />
    </SettingsCard>
  );
}
