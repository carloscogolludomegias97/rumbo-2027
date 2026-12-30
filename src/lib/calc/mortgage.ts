import type { Enums } from "@/lib/supabase/database.types";

export interface Bonus {
  name: string;
  /** Puntos porcentuales que rebaja del TIN. */
  reduction: number;
  /** Coste anual del producto vinculado (seguros, tarjeta…). */
  annualCost: number;
  enabled: boolean;
}

export interface MortgageInput {
  type: Enums<"mortgage_type">;
  principal: number;
  term_years: number;
  fixed_rate: number;
  fixed_years: number;
  spread: number;
  euribor: number;
  opening_fee_pct: number;
  upfront_costs: number;
}

export interface RatePeriod {
  months: number;
  /** TIN anual en %. */
  rate: number;
}

export interface Installment {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
  rate: number;
}

export interface YearRow {
  year: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

export interface MortgageResult {
  firstPayment: number;
  /** Cuota tras el tramo inicial, o null si no cambia. */
  laterPayment: number | null;
  /** TIN bonificado del primer tramo. */
  tin: number;
  laterTin: number | null;
  /** TAE con comisión, gastos iniciales y coste de productos vinculados. */
  tae: number;
  totalInterest: number;
  totalBonusCost: number;
  openingFee: number;
  /** Intereses + comisión + gastos + productos vinculados. */
  totalCost: number;
  schedule: Installment[];
  years: YearRow[];
}

/** Cuota del sistema francés. */
export function monthlyPayment(principal: number, annualRate: number, months: number) {
  if (months <= 0) return 0;
  const i = annualRate / 100 / 12;
  if (Math.abs(i) < 1e-12) return principal / months;
  return (principal * i) / (1 - (1 + i) ** -months);
}

/** Cuadro francés; en cada tramo se recalcula la cuota sobre el capital y plazo restantes. */
export function amortize(principal: number, periods: RatePeriod[]): Installment[] {
  const total = periods.reduce((n, p) => n + p.months, 0);
  const rows: Installment[] = [];
  let balance = principal;
  for (const period of periods) {
    const payment = monthlyPayment(balance, period.rate, total - rows.length);
    const i = period.rate / 100 / 12;
    for (let m = 0; m < period.months; m++) {
      const interest = balance * i;
      const paid = payment - interest;
      balance = Math.max(0, balance - paid);
      rows.push({ month: rows.length + 1, payment, interest, principal: paid, balance, rate: period.rate });
    }
  }
  const last = rows.at(-1);
  if (last && last.balance < 0.01) last.balance = 0;
  return rows;
}

export function ratePeriods(input: MortgageInput, reduction: number): RatePeriod[] {
  const months = Math.round(input.term_years * 12);
  const initial = Math.max(0, input.fixed_rate - reduction);
  if (input.type === "fixed") return [{ months, rate: initial }];
  // El interés total no puede ser negativo (art. 21.4 Ley 5/2019).
  const later = Math.max(0, input.euribor + input.spread - reduction);
  const head = Math.min(months, Math.round(input.fixed_years * 12));
  return [
    { months: head, rate: initial },
    { months: months - head, rate: later },
  ].filter((p) => p.months > 0);
}

/** TAE por bisección: tasa que iguala lo recibido con lo pagado. */
export function effectiveRate(received: number, payments: number[]) {
  if (received <= 0) return 0;
  const npv = (i: number) => {
    let discount = 1;
    let sum = 0;
    for (const p of payments) {
      discount /= 1 + i;
      sum += p * discount;
    }
    return sum - received;
  };
  let lo = 0;
  let hi = 0.05;
  if (npv(lo) <= 0) return 0;
  for (let k = 0; k < 70; k++) {
    const mid = (lo + hi) / 2;
    if (npv(mid) > 0) lo = mid;
    else hi = mid;
  }
  return ((1 + (lo + hi) / 2) ** 12 - 1) * 100;
}

export function evaluateMortgage(input: MortgageInput, bonuses: Bonus[]): MortgageResult {
  const active = bonuses.filter((b) => b.enabled);
  const reduction = active.reduce((n, b) => n + b.reduction, 0);
  const annualCost = active.reduce((n, b) => n + b.annualCost, 0);
  const periods = ratePeriods(input, reduction);
  const schedule = amortize(input.principal, periods);
  const openingFee = (input.principal * input.opening_fee_pct) / 100;
  const totalInterest = schedule.reduce((n, r) => n + r.interest, 0);
  const totalBonusCost = annualCost * input.term_years;
  const years: YearRow[] = [];
  for (const row of schedule) {
    const year = Math.ceil(row.month / 12);
    const y = (years[year - 1] ??= { year, payment: 0, interest: 0, principal: 0, balance: 0 });
    y.payment += row.payment;
    y.interest += row.interest;
    y.principal += row.principal;
    y.balance = row.balance;
  }
  const later = periods[1];
  return {
    firstPayment: schedule[0]?.payment ?? 0,
    laterPayment: later ? (schedule[periods[0].months]?.payment ?? null) : null,
    tin: periods[0]?.rate ?? 0,
    laterTin: later?.rate ?? null,
    tae: effectiveRate(
      input.principal - openingFee - input.upfront_costs,
      schedule.map((r) => r.payment + annualCost / 12),
    ),
    totalInterest,
    totalBonusCost,
    openingFee,
    totalCost: totalInterest + totalBonusCost + openingFee + input.upfront_costs,
    schedule,
    years,
  };
}

/** Compara contratar los productos vinculados activos con no contratar ninguno. */
export function bonusImpact(input: MortgageInput, bonuses: Bonus[]) {
  const withBonuses = evaluateMortgage(input, bonuses);
  const without = evaluateMortgage(input, []);
  return {
    withBonuses,
    without,
    monthlySaving: without.firstPayment - withBonuses.firstPayment,
    /** Positivo: compensa contratar los productos. */
    netSaving: without.totalCost - withBonuses.totalCost,
  };
}
