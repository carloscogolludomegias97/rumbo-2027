import { z } from "zod";
import { Constants } from "@/lib/supabase/database.types";
import { REGIONS } from "@/lib/templates/regions";
import { SNAG_STATUSES } from "@/lib/labels";

const { visibility, priority, mortgage_type } = Constants.public.Enums;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** numeric(12,2): hasta 10 cifras enteras. */
const MAX_AMOUNT = 9_999_999_999.99;

function isRealDate(s: string): boolean {
  const [y, m, d] = s.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function decimalsUpTo(v: number, digits: number): boolean {
  const factor = 10 ** digits;
  return Math.abs(v * factor - Math.round(v * factor)) < 1e-6;
}

const dateField = z
  .string({ error: "Indica una fecha" })
  .regex(DATE_RE, { error: "Usa el formato AAAA-MM-DD" })
  .refine(isRealDate, { error: "La fecha no existe" });

const uuidField = (label: string) => z.uuid({ error: `${label} no es válido` });

/** Importe no negativo (numeric(12,2)). */
const moneyNonNegative = (label: string) =>
  z
    .number({ error: `Introduce ${label}` })
    .min(0, { error: `${label[0].toUpperCase()}${label.slice(1)} no puede ser negativo` })
    .max(MAX_AMOUNT, { error: "El importe es demasiado alto" })
    .refine((v) => decimalsUpTo(v, 2), { error: "Admite como máximo dos decimales" });

/** Porcentaje en [min, max] con hasta tres decimales (numeric(6,3)). */
const percentField = (min: number, max: number, label: string) =>
  z
    .number({ error: `Introduce ${label}` })
    .min(min, { error: `${label[0].toUpperCase()}${label.slice(1)} debe estar entre ${min} y ${max}` })
    .max(max, { error: `${label[0].toUpperCase()}${label.slice(1)} debe estar entre ${min} y ${max}` })
    .refine((v) => decimalsUpTo(v, 3), { error: "Admite como máximo tres decimales" });

const regionIds = new Set(REGIONS.map((r) => r.id));

export const houseProjectSchema = z.object({
  name: z
    .string({ error: "Escribe un nombre" })
    .trim()
    .min(1, { error: "Escribe un nombre" })
    .max(80, { error: "El nombre no puede superar los 80 caracteres" }),
  target_date: dateField,
  price: moneyNonNegative("el precio de la vivienda"),
  region: z
    .string({ error: "Elige una comunidad autónoma" })
    .refine((id) => regionIds.has(id), { error: "Elige una comunidad autónoma válida" }),
  down_payment_pct: percentField(0, 100, "el porcentaje de entrada"),
  vat_pct: percentField(0, 100, "el tipo de IVA o IGIC"),
  ajd_pct: percentField(0, 100, "el tipo de AJD"),
  notary: moneyNonNegative("el coste de notaría"),
  registry: moneyNonNegative("el coste del registro"),
  agency: moneyNonNegative("el coste de la gestoría"),
  appraisal: moneyNonNegative("el coste de la tasación"),
  furnishing: moneyNonNegative("el presupuesto de amueblado"),
  contingency: moneyNonNegative("la reserva para imprevistos"),
});

export const contributionSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si la aportación es personal o compartida" }),
  contributed_by: uuidField("La persona que aporta").nullable(),
  amount: z
    .number({ error: "Introduce un importe" })
    .refine((v) => v !== 0, { error: "La aportación no puede ser cero" })
    .refine((v) => Math.abs(v) <= MAX_AMOUNT, { error: "El importe es demasiado alto" })
    .refine((v) => decimalsUpTo(v, 2), { error: "Admite como máximo dos decimales" }),
  date: dateField,
  note: z.string().trim().max(300, { error: "La nota no puede superar los 300 caracteres" }).nullable(),
});

export const housePaymentSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el pago es personal o compartido" }),
  concept: z
    .string({ error: "Escribe el concepto" })
    .trim()
    .min(1, { error: "Escribe el concepto" })
    .max(200, { error: "El concepto no puede superar los 200 caracteres" }),
  amount: z
    .number({ error: "Introduce un importe" })
    .min(0.01, { error: "El importe debe ser mayor que 0" })
    .max(MAX_AMOUNT, { error: "El importe es demasiado alto" })
    .refine((v) => decimalsUpTo(v, 2), { error: "Admite como máximo dos decimales" }),
  due_date: dateField,
  paid_date: dateField.nullable(),
  notes: z.string().trim().max(2000, { error: "Las notas no pueden superar los 2000 caracteres" }).nullable(),
});

/** Bonificación de la hipoteca, tal como se guarda en `mortgage_offers.bonuses` (jsonb). */
export const bonusSchema = z.object({
  name: z
    .string({ error: "Escribe un nombre" })
    .trim()
    .min(1, { error: "Escribe un nombre" })
    .max(80, { error: "El nombre no puede superar los 80 caracteres" }),
  reduction: z
    .number({ error: "Introduce la reducción" })
    .min(0, { error: "La reducción no puede ser negativa" })
    .max(25, { error: "La reducción no puede superar 25 puntos" }),
  annualCost: moneyNonNegative("el coste anual"),
  enabled: z.boolean({ error: "Indica si está activa" }),
});

export const mortgageOfferSchema = z
  .object({
    visibility: z.enum(visibility, { error: "Elige si la oferta es personal o compartida" }),
    bank: z
      .string({ error: "Escribe el banco" })
      .trim()
      .min(1, { error: "Escribe el banco" })
      .max(80, { error: "El nombre del banco no puede superar los 80 caracteres" }),
    type: z.enum(mortgage_type, { error: "Elige un tipo de hipoteca" }),
    principal: z
      .number({ error: "Introduce el capital" })
      .min(0.01, { error: "El capital debe ser mayor que 0" })
      .max(MAX_AMOUNT, { error: "El capital es demasiado alto" })
      .refine((v) => decimalsUpTo(v, 2), { error: "Admite como máximo dos decimales" }),
    term_years: z
      .number({ error: "Introduce el plazo" })
      .int({ error: "El plazo debe ser un número entero de años" })
      .min(1, { error: "El plazo mínimo es de 1 año" })
      .max(40, { error: "El plazo máximo es de 40 años" }),
    fixed_rate: percentField(0, 25, "el tipo fijo"),
    fixed_years: z
      .number({ error: "Introduce los años del tramo fijo" })
      .min(0, { error: "Los años del tramo fijo no pueden ser negativos" })
      .max(40, { error: "Los años del tramo fijo no pueden superar 40" })
      .refine((v) => decimalsUpTo(v, 1), { error: "Admite como máximo un decimal" }),
    spread: percentField(-5, 25, "el diferencial"),
    euribor: percentField(-5, 25, "el Euríbor"),
    bonuses: z.array(bonusSchema).max(20, { error: "Como máximo 20 bonificaciones" }).default([]),
    opening_fee_pct: percentField(0, 10, "la comisión de apertura"),
    upfront_costs: moneyNonNegative("los gastos iniciales"),
    is_favorite: z.boolean({ error: "Indica si es favorita" }).default(false),
    notes: z.string().trim().max(2000, { error: "Las notas no pueden superar los 2000 caracteres" }).nullable(),
  })
  .refine((v) => v.fixed_years <= v.term_years, {
    error: "El tramo fijo no puede durar más que el plazo total",
    path: ["fixed_years"],
  });

export const snagSchema = z.object({
  visibility: z.enum(visibility, { error: "Elige si el defecto es personal o compartido" }),
  room: z
    .string({ error: "Indica la estancia" })
    .trim()
    .min(1, { error: "Indica la estancia" })
    .max(60, { error: "La estancia no puede superar los 60 caracteres" }),
  description: z
    .string({ error: "Describe el defecto" })
    .trim()
    .min(1, { error: "Describe el defecto" })
    .max(500, { error: "La descripción no puede superar los 500 caracteres" }),
  severity: z.enum(priority, { error: "Elige la gravedad" }),
  status: z.enum(SNAG_STATUSES, { error: "Elige un estado" }),
});

export type HouseProjectInput = z.infer<typeof houseProjectSchema>;
export type ContributionInput = z.infer<typeof contributionSchema>;
export type HousePaymentInput = z.infer<typeof housePaymentSchema>;
export type BonusInput = z.infer<typeof bonusSchema>;
export type MortgageOfferInput = z.infer<typeof mortgageOfferSchema>;
export type SnagInput = z.infer<typeof snagSchema>;
