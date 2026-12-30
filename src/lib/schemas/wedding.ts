import { z } from "zod";
import { Constants } from "@/lib/supabase/database.types";
import { WEDDING_STATUSES } from "@/lib/labels";

const { visibility } = Constants.public.Enums;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** numeric(12,2): hasta 10 cifras enteras. */
const MAX_AMOUNT = 9_999_999_999.99;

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

const moneyNonNegative = (label: string) =>
  z
    .number({ error: `Introduce ${label}` })
    .min(0, { error: `${label[0].toUpperCase()}${label.slice(1)} no puede ser negativo` })
    .max(MAX_AMOUNT, { error: "El importe es demasiado alto" })
    .refine(hasTwoDecimals, { error: "Admite como máximo dos decimales" });

export const weddingSchema = z.object({
  date: dateField,
  venue: z.string().trim().max(120, { error: "El lugar no puede superar los 120 caracteres" }).nullable(),
  guests: z
    .number({ error: "Introduce el número de invitados" })
    .int({ error: "El número de invitados debe ser entero" })
    .min(0, { error: "No puede haber invitados negativos" })
    .max(5000, { error: "Como máximo 5000 invitados" }),
  budget_total: moneyNonNegative("el presupuesto total"),
});

export const weddingItemSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el proveedor es personal o compartido" }),
  category: z
    .string({ error: "Elige una categoría" })
    .trim()
    .min(1, { error: "Elige una categoría" })
    .max(40, { error: "La categoría no puede superar los 40 caracteres" }),
  name: z
    .string({ error: "Escribe un nombre" })
    .trim()
    .min(1, { error: "Escribe un nombre" })
    .max(120, { error: "El nombre no puede superar los 120 caracteres" }),
  vendor: z.string().trim().max(120, { error: "El proveedor no puede superar los 120 caracteres" }).nullable(),
  contact_email: z.email({ error: "El correo no es válido" }).max(254, { error: "El correo es demasiado largo" }).nullable(),
  contact_phone: z.string().trim().max(30, { error: "El teléfono no puede superar los 30 caracteres" }).nullable(),
  website: z.url({ error: "La web no es válida (incluye https://)" }).max(300, { error: "La web es demasiado larga" }).nullable(),
  status: z.enum(WEDDING_STATUSES, { error: "Elige un estado" }),
  budgeted: moneyNonNegative("el importe presupuestado"),
  contracted: moneyNonNegative("el importe contratado"),
  notes: z.string().trim().max(2000, { error: "Las notas no pueden superar los 2000 caracteres" }).nullable(),
});

export const weddingPaymentSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el pago es personal o compartido" }),
  item_id: z.uuid({ error: "El proveedor no es válido" }),
  concept: z
    .string({ error: "Escribe el concepto" })
    .trim()
    .min(1, { error: "Escribe el concepto" })
    .max(200, { error: "El concepto no puede superar los 200 caracteres" }),
  amount: z
    .number({ error: "Introduce un importe" })
    .min(0.01, { error: "El importe debe ser mayor que 0" })
    .max(MAX_AMOUNT, { error: "El importe es demasiado alto" })
    .refine(hasTwoDecimals, { error: "Admite como máximo dos decimales" }),
  due_date: dateField,
  paid_date: dateField.nullable(),
  remind_days: z
    .number({ error: "Introduce los días de aviso" })
    .int({ error: "Los días de aviso deben ser un número entero" })
    .min(0, { error: "No puede ser negativo" })
    .max(60, { error: "Como máximo 60 días" })
    .default(7),
});

export type WeddingInput = z.infer<typeof weddingSchema>;
export type WeddingItemInput = z.infer<typeof weddingItemSchema>;
export type WeddingPaymentInput = z.infer<typeof weddingPaymentSchema>;
