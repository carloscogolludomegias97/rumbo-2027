"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/shared/form-drawer";
import { PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/data/session";
import { hardNavigate } from "@/lib/hard-navigate";
import { getBrowserClient } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  INVITE_INVALID: "Ese código no existe, ha caducado o ya se usó.",
  INVITE_OWN: "Es tu propia invitación. Tiene que aceptarla tu pareja.",
  HOUSEHOLD_FULL: "Ese hogar ya tiene dos personas.",
  ALREADY_LINKED: "Ya estás vinculado a otra persona. Desvincúlate primero en Ajustes.",
};

export function AcceptInvite() {
  const params = useSearchParams();
  const router = useRouter();
  const { partner } = useSession();
  const [code, setCode] = useState(() => (params.get("codigo") ?? "").toUpperCase());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const clean = code.replace(/[^A-Z0-9]/g, "");
  const ready = clean.length === 10;
  const { data: info, isFetching } = useQuery({
    queryKey: ["invite-info", clean],
    enabled: ready,
    queryFn: async () => {
      const { data } = await getBrowserClient().rpc("invite_info", { invite_code: clean });
      return data?.[0] ?? null;
    },
  });

  const accept = async () => {
    setBusy(true);
    const { error: failed } = await getBrowserClient().rpc("accept_invite", { invite_code: clean });
    if (failed) {
      setBusy(false);
      setError(ERRORS[failed.message] ?? "No se ha podido aceptar. Comprueba la conexión.");
      return;
    }
    // Recarga completa: cambia el hogar de todos los datos.
    hardNavigate("/");
  };

  if (partner) {
    return (
      <>
        <PageHeader title="Ya estáis vinculados" description={`Compartes hogar con ${partner.name}.`} />
        <Button onClick={() => router.push("/")}>Ir al inicio</Button>
      </>
    );
  }
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Únete a tu pareja" description="Escribe el código que te ha enviado." />
      <Card className="px-4 sm:px-5">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void accept();
          }}
        >
          <Field label="Código de invitación" error={error ?? (ready && !isFetching && info === null ? ERRORS.INVITE_INVALID : undefined)}>
            {(a) => (
              <Input
                {...a}
                value={code}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="nums tracking-[0.18em]"
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setError(undefined);
                }}
              />
            )}
          </Field>
          {info ? (
            <p className="text-sm">
              <strong className="font-semibold">{info.inviter_name}</strong> te invita a compartir «{info.household_name}». Lo que ya tengas
              marcado como compartido pasará a verlo también; lo personal, no. Los datos de casa y boda serán los suyos.
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={!info || busy}>
            Vincular cuentas
          </Button>
        </form>
      </Card>
    </div>
  );
}
