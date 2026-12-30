import { describe, expect, it } from "vitest";
import {
  computeTotals, milestonePeriods, outflowByMonth, paymentPlan, planGap, safeWebUrl, spreadBudget, templateDueDate, unpaidByDate,
} from "./totals";
import { WEDDING_CATEGORIES, WEDDING_MILESTONES } from "@/lib/templates/wedding-tasks";

const item = (id: string, budgeted: number, contracted = 0, status = "idea") => ({
  id, category: "otros", status, budgeted, contracted,
});
const pay = (item_id: string, amount: number, paid_date: string | null = null, due_date = "2027-05-01") => ({
  item_id, amount, paid_date, due_date,
});

describe("computeTotals", () => {
  it("ignora los descartados salvo lo ya pagado, y compromete lo contratado si lo hay", () => {
    const t = computeTotals(
      [item("a", 1000, 1200), item("b", 500), item("c", 9000, 9000, "discarded")],
      [pay("a", 300, "2027-01-01"), pay("a", 100), pay("c", 50, "2027-01-01")],
      3400,
    );
    expect(t).toEqual({ budgeted: 1500, contracted: 1200, paid: 350, pending: 1400, committed: 1750, ratio: 1750 / 3400 });
  });

  it("no deja pendiente negativo por proveedor", () => {
    const t = computeTotals([item("a", 100), item("b", 100)], [pay("a", 250, "2027-01-01")], 0);
    expect(t.pending).toBe(100);
    expect(t.ratio).toBe(0);
  });
});

describe("pagos", () => {
  it("ordena los pendientes y omite los de descartados", () => {
    const list = unpaidByDate(
      [item("a", 1), item("b", 1, 0, "discarded")],
      [pay("a", 1, null, "2027-09-01"), pay("b", 2), pay("a", 3, null, "2027-02-01")],
    );
    expect(list.map((p) => p.amount)).toEqual([3, 1]);
  });

  it("el plan suma exactamente lo contratado", () => {
    for (const total of [1000, 3333.33, 0.05, 12345.67]) {
      const plan = paymentPlan(total, "2028-06-17", "2027-01-10");
      expect(planGap(total, plan.map((l) => l.amount))).toBe(0);
    }
    expect(paymentPlan(100, "2028-06-17", "2028-05-01").map((l) => l.due_date)).toEqual([
      "2028-05-01", "2028-05-01", "2028-06-10",
    ]);
  });
});

describe("outflowByMonth", () => {
  it("lleva lo vencido al mes actual y llega hasta la boda", () => {
    const data = outflowByMonth(
      [pay("a", 10, null, "2026-11-01"), pay("a", 5, "2026-12-02"), pay("a", 7, null, "2027-02-01")],
      "2026-12",
      "2027-03",
    );
    expect(data.map((d) => [d.month, d.paid, d.pending])).toEqual([
      ["2026-12", 5, 10], ["2027-01", 0, 0], ["2027-02", 0, 7], ["2027-03", 0, 0],
    ]);
  });
});

describe("plantillas y reparto", () => {
  it("reparte redondeando a 10 €", () => {
    const lines = spreadBudget(30000, WEDDING_CATEGORIES);
    expect(lines[0].budgeted).toBe(13500);
    expect(lines.every((l) => l.budgeted % 10 === 0)).toBe(true);
  });

  it("calcula periodos y marca el actual", () => {
    const periods = milestonePeriods(WEDDING_MILESTONES, "2028-06-17", "2026-12-30");
    expect(periods[0]).toMatchObject({ start: "2026-12-17", end: "2027-06-16", current: true });
    expect(periods.at(-1)).toMatchObject({ start: "2028-06-10", end: "2028-06-17" });
  });

  it("no fecha tareas en el pasado", () => {
    expect(templateDueDate("2028-06-17", 18, "2026-12-30")).toBe("2027-01-13");
    expect(templateDueDate("2028-06-17", 0.25, "2026-12-30")).toBe("2028-06-10");
  });
});

describe("safeWebUrl", () => {
  it("sólo admite http y https", () => {
    expect(safeWebUrl("javascript:alert(1)")).toBeNull();
    expect(safeWebUrl("nada")).toBeNull();
    expect(safeWebUrl("https://finca.es")).toBe("https://finca.es/");
  });
});
