"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getServerClient } from "@/lib/supabase/server";
import { safeNext } from "./safe-next";

export interface AuthState {
  error?: string;
  message?: string;
  fields?: Record<string, string[] | undefined>;
  email?: string;
}

const email = z.email("Escribe un correo válido");
const password = z.string().min(8, "Usa al menos 8 caracteres").max(72, "Usa como máximo 72 caracteres");

async function origin() {
  return process.env.NEXT_PUBLIC_APP_URL || (await headers()).get("origin") || "";
}

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "Escribe tu contraseña") }).safeParse(Object.fromEntries(form));
  const typed = text(form, "email");
  if (!parsed.success) return { fields: z.flattenError(parsed.error).fieldErrors, email: typed };
  const supabase = await getServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Confirma tu correo antes de entrar. Te enviamos un enlace al registrarte.", email: typed };
    if (error.code === "invalid_credentials") return { error: "El correo o la contraseña no coinciden.", email: typed };
    return { error: "No se ha podido iniciar sesión. Inténtalo de nuevo en unos minutos.", email: typed };
  }
  redirect(safeNext(text(form, "next")));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z
    .object({ name: z.string().trim().min(1, "Escribe tu nombre").max(60, "Usa un nombre más corto"), email, password })
    .safeParse(Object.fromEntries(form));
  const typed = text(form, "email");
  if (!parsed.success) return { fields: z.flattenError(parsed.error).fieldErrors, email: typed };
  const next = safeNext(text(form, "next"));
  const supabase = await getServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.name },
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return { error: "Ya hay una cuenta con ese correo. Inicia sesión.", email: typed };
    if (error.code === "weak_password") return { fields: { password: ["Elige una contraseña más difícil de adivinar"] }, email: typed };
    return { error: "No se ha podido crear la cuenta. Inténtalo de nuevo en unos minutos.", email: typed };
  }
  if (data.session) redirect(next);
  return { message: `Te hemos enviado un enlace a ${parsed.data.email}. Ábrelo para activar la cuenta.` };
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fields: z.flattenError(parsed.error).fieldErrors };
  const supabase = await getServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await origin()}/auth/confirm?next=/nueva-contrasena`,
  });
  // Misma respuesta exista o no la cuenta.
  return { message: "Si hay una cuenta con ese correo, recibirás un enlace para cambiar la contraseña." };
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fields: z.flattenError(parsed.error).fieldErrors };
  const supabase = await getServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { error: error.code === "same_password" ? "Es la misma contraseña que ya tenías." : "El enlace ha caducado. Pide uno nuevo." };
  }
  redirect("/");
}
