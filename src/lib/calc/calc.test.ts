import { describe, expect, it } from "vitest";
import { occurrences, shares, splitSummary, yearlyCost } from "./finance";
import { houseBudget, houseProgress } from "./house";
import { amortize, bonusImpact, evaluateMortgage, monthlyPayment, type MortgageInput } from "./mortgage";

const fixed: MortgageInput = {
  type: "fixed", principal: 200_000, term_years: 30, fixed_rate: 3, fixed_years: 0, spread: 0, euribor: 2.2,
  opening_fee_pct: 0, upfront_costs: 0,
};

describe("hipoteca", () => {
  it("calcula la cuota francesa conocida (200.000 €, 3 %, 30 años)", () => {
    expect(monthlyPayment(200_000, 3, 360)).toBeCloseTo(843.21, 2);
    expect(monthlyPayment(120_000, 0, 120)).toBe(1000);
  });
  it("amortiza exactamente el capital y termina en cero", () => {
    const rows = amortize(200_000, [{ months: 120, rate: 2 }, { months: 240, rate: 4 }]);
    expect(rows).toHaveLength(360);
    expect(rows.reduce((n, r) => n + r.principal, 0)).toBeCloseTo(200_000, 4);
    expect(rows.at(-1)?.balance).toBe(0);
    expect(rows[120].payment).toBeGreaterThan(rows[119].payment);
  });
  it("sin gastos la TAE es la capitalización del TIN; con comisión sube", () => {
    const base = evaluateMortgage(fixed, []);
    expect(base.tae).toBeCloseTo(((1 + 0.03 / 12) ** 12 - 1) * 100, 6);
    expect(evaluateMortgage({ ...fixed, opening_fee_pct: 1 }, []).tae).toBeGreaterThan(base.tae);
  });
  it("mixta: aplica bonificación en ambos tramos", () => {
    const r = evaluateMortgage(
      { ...fixed, type: "mixed", fixed_rate: 2.5, fixed_years: 5, spread: 0.8 },
      [{ name: "Nómina", reduction: 0.5, annualCost: 0, enabled: true }, { name: "Alarma", reduction: 1, annualCost: 500, enabled: false }],
    );
    expect(r.tin).toBeCloseTo(2);
    expect(r.laterTin).toBeCloseTo(2.5);
    expect(r.laterPayment).toBeGreaterThan(r.firstPayment);
    expect(r.totalBonusCost).toBe(0);
  });
  it("detecta que un seguro caro no compensa", () => {
    const impact = bonusImpact(fixed, [{ name: "Seguro", reduction: 0.1, annualCost: 900, enabled: true }]);
    expect(impact.monthlySaving).toBeGreaterThan(0);
    expect(impact.netSaving).toBeLessThan(0);
  });
});

describe("obra nueva", () => {
  const project = {
    price: 300_000, down_payment_pct: 20, vat_pct: 10, ajd_pct: 0.75, notary: 900, registry: 500, agency: 400,
    appraisal: 400, furnishing: 15_000, contingency: 5_000,
  };
  it("desglosa el dinero propio necesario", () => {
    const b = houseBudget(project);
    expect(b.totalNeeded).toBe(60_000 + 30_000 + 2_250 + 2_200 + 20_000);
    expect(b.mortgagePrincipal).toBe(240_000);
    expect(b.taxes).toBe(32_250);
  });
  it("los pagos a la promotora no cuentan dos veces", () => {
    const p = houseProgress(100_000, [{ amount: 40_000 }], [{ amount: 10_000, paid_date: "2027-01-10" }, { amount: 5_000, paid_date: null }], 304);
    expect(p).toMatchObject({ saved: 40_000, paid: 10_000, available: 30_000, remaining: 60_000, monthsLeft: 10, monthlyNeeded: 6_000 });
  });
});

describe("finanzas", () => {
  const members = [{ id: "a", monthlyIncome: 3000 }, { id: "b", monthlyIncome: 1000 }];
  const tx = (amount: number, paid_by: string | null, extra = {}) => ({
    amount, paid_by, kind: "expense" as const, date: "2027-01-05", category_id: null, visibility: "shared" as const, split: null, ...extra,
  });
  it("reparto proporcional, y a medias si nadie declara ingresos", () => {
    expect(shares(members, "proportional").get("a")).toBe(0.75);
    expect(shares(members.map((m) => ({ ...m, monthlyIncome: 0 })), "proportional").get("a")).toBe(0.5);
  });
  it("calcula la transferencia y la descuenta al saldar", () => {
    const list = [tx(100, "a"), tx(40, "b"), tx(500, null), tx(80, "a", { visibility: "personal" })];
    expect(splitSummary(list, [], members, "equal").transfer).toEqual({ from: "b", to: "a", amount: 30 });
    expect(splitSummary(list, [{ from_user: "b", to_user: "a", amount: 30 }], members, "equal").transfer).toBeNull();
    expect(splitSummary(list, [], members, "equal").sharedTotal).toBe(640);
  });
  it("recurrente del día 31 se ajusta sin derivar", () => {
    const r = { amount: 10, kind: "expense" as const, frequency: "monthly" as const, start_date: "2027-01-31", end_date: null, active: true };
    expect(occurrences(r, "2027-02-01", "2027-04-30")).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(yearlyCost(r, 2027)).toBe(120);
  });
});
