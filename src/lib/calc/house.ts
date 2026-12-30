import type { Tables } from "@/lib/supabase/database.types";

export type HouseProject = Pick<
  Tables<"house_projects">,
  | "price" | "down_payment_pct" | "vat_pct" | "ajd_pct" | "notary" | "registry" | "agency" | "appraisal"
  | "furnishing" | "contingency"
>;

export interface CostLine {
  id: "down" | "vat" | "ajd" | "notary" | "registry" | "agency" | "appraisal" | "furnishing" | "contingency";
  label: string;
  amount: number;
  group: "entrada" | "impuestos" | "gastos" | "colchon";
}

export interface HouseBudget {
  lines: CostLine[];
  /** Dinero propio necesario hasta entrar a vivir. */
  totalNeeded: number;
  taxes: number;
  mortgagePrincipal: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * Compra de obra nueva: IVA y AJD se calculan sobre el precio sin impuestos.
 * El AJD de la hipoteca lo paga el banco, así que no aparece.
 */
export function houseBudget(p: HouseProject): HouseBudget {
  const pct = (v: number) => cents((p.price * v) / 100);
  const lines: CostLine[] = [
    { id: "down", label: "Entrada", amount: pct(p.down_payment_pct), group: "entrada" },
    { id: "vat", label: "IVA de obra nueva", amount: pct(p.vat_pct), group: "impuestos" },
    { id: "ajd", label: "AJD", amount: pct(p.ajd_pct), group: "impuestos" },
    { id: "notary", label: "Notaría", amount: p.notary, group: "gastos" },
    { id: "registry", label: "Registro", amount: p.registry, group: "gastos" },
    { id: "agency", label: "Gestoría", amount: p.agency, group: "gastos" },
    { id: "appraisal", label: "Tasación", amount: p.appraisal, group: "gastos" },
    { id: "furnishing", label: "Muebles", amount: p.furnishing, group: "colchon" },
    { id: "contingency", label: "Imprevistos", amount: p.contingency, group: "colchon" },
  ];
  return {
    lines,
    totalNeeded: cents(lines.reduce((n, l) => n + l.amount, 0)),
    taxes: cents(lines.filter((l) => l.group === "impuestos").reduce((n, l) => n + l.amount, 0)),
    mortgagePrincipal: cents(p.price - pct(p.down_payment_pct)),
  };
}

export interface HouseProgress {
  /** Todo lo aportado a la hucha, incluido lo que ya se pagó con ella. */
  saved: number;
  /** Pagado a la promotora (IVA incluido). */
  paid: number;
  /** Lo que queda en la hucha ahora mismo. */
  available: number;
  remaining: number;
  ratio: number;
  monthsLeft: number;
  monthlyNeeded: number;
}

/** Los pagos a la promotora salen de la hucha: no suman ahorro, sólo reducen lo disponible. */
export function houseProgress(
  totalNeeded: number,
  contributions: { amount: number }[],
  payments: { amount: number; paid_date: string | null }[],
  daysLeft: number,
): HouseProgress {
  const saved = cents(contributions.reduce((n, c) => n + c.amount, 0));
  const paid = cents(payments.filter((p) => p.paid_date).reduce((n, p) => n + p.amount, 0));
  const remaining = Math.max(0, cents(totalNeeded - saved));
  const monthsLeft = Math.max(0, Math.ceil(daysLeft / 30.44));
  return {
    saved,
    paid,
    available: cents(saved - paid),
    remaining,
    ratio: totalNeeded > 0 ? Math.min(1, Math.max(0, saved / totalNeeded)) : 0,
    monthsLeft,
    monthlyNeeded: remaining === 0 ? 0 : cents(remaining / Math.max(1, monthsLeft)),
  };
}
