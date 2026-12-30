import { describe, expect, it } from "vitest";
import { layoutColumns, monthGrid, shiftEnd, weekDays } from "./layout";
import { buildRrule, parseRepeat } from "./recurrence";

describe("rangos", () => {
  it("la semana empieza en lunes", () => {
    expect(weekDays("2027-01-03")[0]).toBe("2026-12-28");
  });
  it("el mes cubre semanas completas", () => {
    expect(monthGrid("2027-02-15")).toHaveLength(28);
    const march = monthGrid("2027-03-15");
    expect([march[0], march.at(-1), march.length]).toEqual(["2027-03-01", "2027-04-04", 35]);
  });
});

describe("layoutColumns", () => {
  it("reparte los solapados y reutiliza columnas libres", () => {
    const placed = layoutColumns([
      { id: "a", start: 540, end: 660 },
      { id: "b", start: 570, end: 600 },
      { id: "c", start: 600, end: 630 },
      { id: "d", start: 720, end: 780 },
    ]);
    expect(placed.map((p) => [p.id, p.column, p.columns])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 1, 2], ["d", 0, 1]]);
  });
});

describe("shiftEnd", () => {
  it("conserva la duración al mover el inicio", () => {
    const end = shiftEnd({ date: "2027-03-27", time: "23:00" }, { date: "2027-03-28", time: "23:30" }, { date: "2027-03-28", time: "01:00" });
    expect(end).toEqual({ date: "2027-03-29", time: "01:30" });
  });
});

describe("repetición", () => {
  it("va y vuelve con fecha final", () => {
    const rule = buildRrule("WEEKLY", "2027-06-30", false);
    expect(rule).toBe("FREQ=WEEKLY;UNTIL=20270630T215959Z");
    expect(parseRepeat(rule)).toEqual({ repeat: "WEEKLY", until: "2027-06-30" });
  });
  it("deja como personalizada lo que no sabe editar", () => {
    expect(parseRepeat("FREQ=WEEKLY;BYDAY=MO,WE").repeat).toBe("custom");
  });
});
