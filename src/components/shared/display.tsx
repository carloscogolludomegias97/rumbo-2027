"use client";

import { Gem, KeyRound, Lock, Orbit, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PROJECT_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/format";
import type { Enums } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

export const PROJECT_ICONS: Record<Enums<"project">, LucideIcon> = { general: Orbit, casa: KeyRound, boda: Gem };

/** Clases completas (Tailwind no detecta nombres construidos). */
export const PROJECT_STYLES: Record<Enums<"project">, { bg: string; ink: string; soft: string; border: string }> = {
  general: { bg: "bg-general", ink: "text-general-ink", soft: "bg-general/12", border: "border-general" },
  casa: { bg: "bg-casa", ink: "text-casa-ink", soft: "bg-casa/12", border: "border-casa" },
  boda: { bg: "bg-boda", ink: "text-boda-ink", soft: "bg-boda/12", border: "border-boda" },
};

export function ProjectBadge({ project, className }: { project: Enums<"project">; className?: string }) {
  const Icon = PROJECT_ICONS[project];
  const s = PROJECT_STYLES[project];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium", s.soft, s.ink, className)}>
      <Icon className="size-3" aria-hidden />
      {PROJECT_LABELS[project]}
    </span>
  );
}

/** Candado para lo que sólo ve quien lo creó. Lo compartido no lleva marca. */
export function PersonalMark({ visibility }: { visibility: Enums<"visibility"> }) {
  if (visibility === "shared") return null;
  return (
    <span title="Solo lo ves tú" className="inline-flex text-muted-foreground">
      <Lock className="size-3" aria-hidden />
      <span className="sr-only">Personal</span>
    </span>
  );
}

export function Money({
  value, decimals, signed, className,
}: { value: number; decimals?: 0 | 2; signed?: boolean; className?: string }) {
  return <span className={cn("nums whitespace-nowrap", className)}>{formatMoney(value, { decimals, signed })}</span>;
}

/** Cifra con su nombre. Para filas de resumen; sin tarjeta propia. */
export function Stat({
  label, value, note, className,
}: { label: string; value: ReactNode; note?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="truncate text-sm text-muted-foreground">{label}</p>
      <p className="nums mt-0.5 truncate text-xl font-semibold tracking-tight">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}
