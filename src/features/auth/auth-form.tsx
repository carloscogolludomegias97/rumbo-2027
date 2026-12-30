"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, type ReactNode } from "react";
import { Field } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestReset, signIn, signUp, updatePassword, type AuthState } from "./actions";

type Mode = "login" | "registro" | "recuperar" | "nueva";

const COPY: Record<Mode, { title: string; intro: string; submit: string }> = {
  login: { title: "Entra en Rumbo", intro: "Tu año, vuestra casa y vuestra boda.", submit: "Entrar" },
  registro: {
    title: "Crea tu cuenta",
    intro: "Cada uno tiene la suya. Después las vinculáis con un código.",
    submit: "Crear cuenta",
  },
  recuperar: { title: "Recupera el acceso", intro: "Te enviaremos un enlace para elegir otra contraseña.", submit: "Enviar enlace" },
  nueva: { title: "Nueva contraseña", intro: "Elige una de al menos 8 caracteres.", submit: "Guardar contraseña" },
};
const ACTIONS: Record<Mode, (s: AuthState, f: FormData) => Promise<AuthState>> = {
  login: signIn, registro: signUp, recuperar: requestReset, nueva: updatePassword,
};

export function AuthForm({ mode }: { mode: Mode }) {
  const [state, action, pending] = useActionState(ACTIONS[mode], {});
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const suffix = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  const { title, intro, submit } = COPY[mode];

  if (state.message) {
    return (
      <Shell title="Revisa tu correo" intro={state.message}>
        <Link href="/login" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Volver a iniciar sesión
        </Link>
      </Shell>
    );
  }
  return (
    <Shell title={title} intro={intro}>
      <form action={action} noValidate className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {state.error ?? (params.get("aviso") === "enlace" && mode === "login") ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.error ?? "Ese enlace ha caducado o ya se usó."}
          </p>
        ) : null}
        {mode === "registro" ? (
          <Field label="Nombre" error={state.fields?.name?.[0]}>
            {(a) => <Input {...a} name="name" autoComplete="given-name" />}
          </Field>
        ) : null}
        {mode !== "nueva" ? (
          <Field label="Correo" error={state.fields?.email?.[0]}>
            {(a) => <Input {...a} name="email" type="email" autoComplete="email" defaultValue={state.email} key={state.email} />}
          </Field>
        ) : null}
        {mode !== "recuperar" ? (
          <Field label="Contraseña" error={state.fields?.password?.[0]}>
            {(a) => (
              <Input {...a} name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} />
            )}
          </Field>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
          {submit}
        </Button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            <Link href={`/registro${suffix}`} className="py-1 font-medium text-primary underline-offset-4 hover:underline">
              Crear una cuenta
            </Link>
            <Link href="/recuperar" className="py-1 underline-offset-4 hover:underline">
              He olvidado la contraseña
            </Link>
          </>
        ) : mode !== "nueva" ? (
          <Link href={`/login${suffix}`} className="py-1 underline-offset-4 hover:underline">
            Ya tengo cuenta
          </Link>
        ) : null}
      </div>
    </Shell>
  );
}

function Shell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="glass w-full max-w-sm rounded-3xl p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">{intro}</p>
      {children}
    </div>
  );
}
