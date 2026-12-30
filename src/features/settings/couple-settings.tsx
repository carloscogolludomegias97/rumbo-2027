"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, HeartHandshake, Share2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete, Field } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SESSION_KEY, useSession } from "@/lib/data/session";
import { formatDate, toDateStr } from "@/lib/dates";
import { hardNavigate } from "@/lib/hard-navigate";
import { getBrowserClient } from "@/lib/supabase/client";
import { SettingsCard } from "./settings-view";

const INVITE_KEY = ["invite"];

export function CoupleSettings() {
  const { partner, household } = useSession();
  return partner ? <Linked name={partner.name} household={household} /> : <Invite />;
}

function Linked({ name, household }: { name: string; household: { id: string; name: string } }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(household.name);
  const [leaving, setLeaving] = useState(false);

  const rename = async () => {
    const value = title.trim().slice(0, 60);
    if (!value) return;
    const { error } = await getBrowserClient().from("households").update({ name: value }).eq("id", household.id);
    if (error) return toast.error("No se ha podido guardar el nombre", { description: "Comprueba la conexión." });
    await qc.invalidateQueries({ queryKey: SESSION_KEY });
    toast.success("Nombre guardado");
  };
  const leave = async () => {
    const { error } = await getBrowserClient().rpc("leave_household");
    if (error) return toast.error("No se ha podido desvincular", { description: "Comprueba la conexión." });
    hardNavigate("/");
  };

  return (
    <SettingsCard title="En pareja" description={`Tu cuenta y la de ${name} están vinculadas.`}>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void rename();
        }}
      >
        <Field label="Nombre del hogar" className="flex-1">
          {(a) => <Input {...a} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />}
        </Field>
        <Button type="submit" variant="secondary" disabled={title.trim() === household.name}>
          Guardar
        </Button>
      </form>
      <button onClick={() => setLeaving(true)} className="w-fit py-1 text-sm text-muted-foreground underline-offset-4 hover:text-destructive hover:underline">
        Desvincular mi cuenta
      </button>
      <ConfirmDelete
        open={leaving}
        onOpenChange={setLeaving}
        target="la vinculación"
        detail={`Te llevas lo personal. Todo lo compartido, incluidas la casa y la boda, se queda con ${name}.`}
        onConfirm={() => void leave()}
      />
    </SettingsCard>
  );
}

function Invite() {
  const qc = useQueryClient();
  const { data: invite } = useQuery({
    queryKey: INVITE_KEY,
    queryFn: async () => {
      const { data, error } = await getBrowserClient()
        .from("household_invites").select("code, expires_at").is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const create = async () => {
    const { error } = await getBrowserClient().rpc("create_invite");
    if (error) return toast.error("No se ha podido crear la invitación", { description: "Comprueba la conexión." });
    await qc.invalidateQueries({ queryKey: INVITE_KEY });
  };
  const link = () => `${window.location.origin}/invitacion?codigo=${invite?.code ?? ""}`;
  const share = async () => {
    if ("share" in navigator) await navigator.share({ title: "Rumbo 2027", text: "Únete a nuestro hogar en Rumbo", url: link() }).catch(() => undefined);
    else await copy(link());
  };
  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success("Copiado");
  };

  return (
    <SettingsCard
      title="Vincula a tu pareja"
      description="Cada uno mantiene su cuenta. Al vincularos veréis lo marcado como compartido; lo personal sigue siendo solo tuyo."
    >
      {invite ? (
        <div className="rounded-xl bg-secondary p-4">
          <p className="nums text-2xl font-semibold tracking-[0.18em] select-all">{invite.code}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Válido hasta el {formatDate(toDateStr(new Date(invite.expires_at)), "short")}. Solo se puede usar una vez.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => void share()}>
              <Share2 aria-hidden /> Enviar enlace
            </Button>
            <Button variant="outline" onClick={() => void copy(invite.code)}>
              <Copy aria-hidden /> Copiar código
            </Button>
          </div>
        </div>
      ) : (
        <Button className="w-fit" onClick={() => void create()}>
          <HeartHandshake aria-hidden /> Crear invitación
        </Button>
      )}
      <Link href="/invitacion" className="w-fit py-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
        Tengo un código
      </Link>
    </SettingsCard>
  );
}
