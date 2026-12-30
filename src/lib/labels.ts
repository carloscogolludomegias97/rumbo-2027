import type { Enums } from "@/lib/supabase/database.types";

// Valores de columnas `text` con CHECK en la base de datos. Los esquemas Zod
// los reutilizan para no duplicarlos.
export const WEDDING_STATUSES = ["idea", "contacted", "quoted", "booked", "discarded"] as const;
export type WeddingStatus = (typeof WEDDING_STATUSES)[number];

export const SNAG_STATUSES = ["open", "reported", "fixed"] as const;
export type SnagStatus = (typeof SNAG_STATUSES)[number];

export const ASSET_KINDS = ["account", "savings", "investment", "property", "debt"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const PROJECT_LABELS: Record<Enums<"project">, string> = {
  general: "General",
  casa: "Casa",
  boda: "Boda",
};

export const STATUS_LABELS: Record<Enums<"task_status">, string> = {
  todo: "Por hacer",
  doing: "En curso",
  done: "Hecha",
};

export const PRIORITY_LABELS: Record<Enums<"priority">, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
};

export const VISIBILITY_LABELS: Record<Enums<"visibility">, string> = {
  personal: "Personal",
  shared: "Compartido",
};

export const MONEY_KIND_LABELS: Record<Enums<"money_kind">, string> = {
  income: "Ingreso",
  expense: "Gasto",
};

export const FREQUENCY_LABELS: Record<Enums<"frequency">, string> = {
  weekly: "Semanal",
  monthly: "Mensual",
  bimonthly: "Bimestral",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  yearly: "Anual",
};

export const MORTGAGE_TYPE_LABELS: Record<Enums<"mortgage_type">, string> = {
  fixed: "Fija",
  mixed: "Mixta",
  variable: "Variable",
};

export const SPLIT_LABELS: Record<Enums<"split_mode">, string> = {
  equal: "A partes iguales",
  proportional: "Proporcional a ingresos",
};

export const WEDDING_STATUS_LABELS: Record<WeddingStatus, string> = {
  idea: "Idea",
  contacted: "Contactado",
  quoted: "Presupuestado",
  booked: "Contratado",
  discarded: "Descartado",
};

export const SNAG_STATUS_LABELS: Record<SnagStatus, string> = {
  open: "Abierto",
  reported: "Reportado",
  fixed: "Resuelto",
};

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  account: "Cuenta",
  savings: "Ahorro",
  investment: "Inversión",
  property: "Inmueble",
  debt: "Deuda",
};
