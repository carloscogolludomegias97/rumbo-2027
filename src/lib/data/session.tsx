"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { hardNavigate } from "@/lib/hard-navigate";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export interface Member {
  id: string;
  name: string;
  monthlyIncome: number;
}

export interface Session {
  userId: string;
  email: string;
  me: Member;
  /** null hasta que la pareja acepte la invitación. */
  partner: Member | null;
  members: Member[];
  household: Pick<Tables<"households">, "id" | "name" | "split_mode">;
  /** Nombre para mostrar: «Tú», el de la pareja o «Ambos» si es null. */
  nameOf: (id: string | null) => string;
}

export const SESSION_KEY = ["session"] as const;

interface SessionData {
  userId: string;
  email: string;
  members: Member[];
  household: Session["household"];
}

async function fetchSession(): Promise<SessionData> {
  const supabase = getBrowserClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    // Sesión caducada de verdad (no un fallo de red): a iniciar sesión.
    if (authError && authError.status && authError.status < 500 && navigator.onLine) hardNavigate("/login");
    throw new Error("Sin sesión");
  }
  const [members, household] = await Promise.all([
    supabase.from("household_members").select("user_id, monthly_income, profiles(display_name)").order("joined_at"),
    supabase.from("households").select("id, name, split_mode").single(),
  ]);
  if (members.error) throw new Error(members.error.message);
  if (household.error) throw new Error(household.error.message);
  return {
    userId: auth.user.id,
    email: auth.user.email ?? "",
    household: household.data,
    members: members.data.map((m) => ({
      id: m.user_id,
      name: m.profiles?.display_name ?? "Pareja",
      monthlyIncome: Number(m.monthly_income),
    })),
  };
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: (error: Error | null) => ReactNode }) {
  const { data, error } = useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession });
  const value = useMemo<Session | null>(() => {
    if (!data) return null;
    const me = data.members.find((m) => m.id === data.userId);
    if (!me) return null;
    const partner = data.members.find((m) => m.id !== data.userId) ?? null;
    return {
      ...data,
      me,
      partner,
      nameOf: (id) =>
        id === null ? "Ambos" : id === data.userId ? "Tú" : (data.members.find((m) => m.id === id)?.name ?? "Alguien"),
    };
  }, [data]);
  if (!value) return fallback(error);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession fuera de SessionProvider");
  return session;
}
