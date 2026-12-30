import { expect, it } from "vitest";
import { routeScale, routeTicks, routeY } from "./route-line";

it("la escala cubre los hitos y recorta lo que queda fuera", () => {
  const s = routeScale(["2027-12-15", "2028-06-17"]);
  expect(s.at("2026-12-30")).toBe(0);
  expect(s.at("2027-12-15")).toBeGreaterThan(0.5);
  expect(s.at("2028-06-17")).toBeLessThan(1);
  expect(routeTicks(s).map((t) => t.label).slice(0, 5)).toEqual(["2027", "abr", "jul", "oct", "2028"]);
});

it("la ruta no se sale del lienzo", () => {
  for (let x = 0; x <= 1; x += 0.01) {
    expect(routeY(x)).toBeGreaterThan(0.08);
    expect(routeY(x)).toBeLessThan(0.95);
  }
});
