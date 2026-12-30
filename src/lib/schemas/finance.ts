import { z } from "zod";
import { Constants } from "@/lib/supabase/database.types";
import { ASSET_KINDS } from "@/lib/labels";

const { visibility, money_kind, split_mode, frequency } = Constants.public.Enums;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** numeric(12,2) en la base: hasta 10 cifras enteras. */
const MAX_AMOUNT = 9_999_999_999.99;
/** numeric(14,2): saldos de patrimonio, hasta 12 cifras enteras. */
const MAX_BALANCE = 999_999_999_999.99;

function isRealDate(s: string): boolean {
  const [y, m, d] = s.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function hasTwoDecimals(v: number): boolean {
  return Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
}

const dateField = z
  .string({ error: "Indica una fecha" })
  .regex(DATE_RE, { error: "Usa el formato AAAA-MM-DD" })
  .refine(isRealDate, { error: "La fecha no existe" });

const amountField = (minMessage: string) =>
  z
    .number({ error: "Introduce un importe" })
    .min(0.01, { error: minMessage })
    .max(MAX_AMOUNT, { error: "El importe es demasiado alto" })
    .refine(hasTwoDecimals, { error: "El importe admite como máximo dos decimales" });

const uuidField = (label: string) => z.uuid({ error: `${label} no es válido` });

const noteField = z.string().trim().max(1000, { error: "La nota no puede superar los 1000 caracteres" });

export const transactionSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el movimiento es personal o compartido" }),
  kind: z.enum(money_kind, { error: "Elige si es ingreso o gasto" }),
  amount: amountField("El importe debe ser mayor que 0"),
  date: dateField,
  description: z
    .string({ error: "Escribe una descripción" })
    .trim()
    .min(1, { error: "Escribe una descripción" })
    .max(300, { error: "La descripción no puede superar los 300 caracteres" }),
  notes: noteField.nullable(),
  category_id: uuidField("La categoría").nullable(),
  paid_by: uuidField("La persona que paga").nullable(),
  split: z.enum(split_mode, { error: "Elige un tipo de reparto" }).nullable(),
});

export const recurringSchema = z
  .object({
    visibility: z.enum(visibility, { error: "Elige si el cargo es personal o compartido" }),
    name: z
      .string({ error: "Escribe un nombre" })
      .trim()
      .min(1, { error: "Escribe un nombre" })
      .max(120, { error: "El nombre no puede superar los 120 caracteres" }),
    kind: z.enum(money_kind, { error: "Elige si es ingreso o gasto" }),
    amount: amountField("El importe debe ser mayor que 0"),
    category_id: uuidField("La categoría").nullable(),
    paid_by: uuidField("La persona que paga").nullable(),
    frequency: z.enum(frequency, { error: "Elige una frecuencia" }),
    start_date: dateField,
    end_date: dateField.nullable(),
    is_subscription: z.boolean({ error: "Indica si es una suscripción" }).default(false),
    auto_create: z.boolean({ error: "Indica si se crea automáticamente" }).default(true),
    active: z.boolean({ error: "Indica si está activo" }).default(true),
  })
  .refine((v) => v.end_date === null || v.end_date >= v.start_date, {
    error: "La fecha de fin no puede ser anterior a la de inicio",
    path: ["end_date"],
  });

export const budgetSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el presupuesto es personal o compartido" }),
  category_id: uuidField("La categoría"),
  monthly_amount: amountField("El presupuesto mensual debe ser mayor que 0"),
});

export const settlementSchema = z
  .object({
    visibility: z.enum(visibility, { error: "Elige si el pago es personal o compartido" }),
    from_user: uuidField("La persona que paga"),
    to_user: uuidField("La persona que recibe"),
    amount: amountField("El importe debe ser mayor que 0"),
    date: dateField,
    note: z.string().trim().max(300, { error: "La nota no puede superar los 300 caracteres" }).nullable(),
  })
  .refine((v) => v.from_user !== v.to_user, {
    error: "Quien paga y quien recibe deben ser personas distintas",
    path: ["to_user"],
  });

export const assetSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el activo es personal o compartido" }),
  name: z
    .string({ error: "Escribe un nombre" })
    .trim()
    .min(1, { error: "Escribe un nombre" })
    .max(80, { error: "El nombre no puede superar los 80 caracteres" }),
  kind: z.enum(ASSET_KINDS, { error: "Elige un tipo de activo" }),
  balance: z
    .number({ error: "Introduce un saldo" })
    .min(-MAX_BALANCE, { error: "El saldo es demasiado bajo" })
    .max(MAX_BALANCE, { error: "El saldo es demasiado alto" })
    .refine(hasTwoDecimals, { error: "El saldo admite como máximo dos decimales" }),
});

export const categorySchema = z.object({
  name: z
    .string({ error: "Escribe un nombre" })
    .trim()
    .min(1, { error: "Escribe un nombre" })
    .max(60, { error: "El nombre no puede superar los 60 caracteres" }),
  kind: z.enum(money_kind, { error: "Elige si es ingreso o gasto" }).default("expense"),
  icon: z
    .string()
    .trim()
    .min(1, { error: "Elige un icono" })
    .max(40, { error: "El icono no puede superar los 40 caracteres" })
    .default("tag"),
  color_slot: z
    .number({ error: "Elige un color" })
    .int({ error: "Elige un color válido" })
    .min(1, { error: "Elige un color válido" })
    .max(8, { error: "Elige un color válido" }),
  keywords: z
    .array(z.string().trim().min(1, { error: "Las palabras clave no pueden estar vacías" }).max(40, { error: "Cada palabra clave, como máximo 40 caracteres" }))
    .max(30, { error: "Como máximo 30 palabras clave" })
    .default([]),
});

export type TransactionInput = z.infer<typeof transactionSchema>;
export type RecurringInput = z.infer<typeof recurringSchema>;
export type BudgetInput = z.infer<typeof budgetSchema>;
export type SettlementInput = z.infer<typeof settlementSchema>;
export type AssetInput = z.infer<typeof assetSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
