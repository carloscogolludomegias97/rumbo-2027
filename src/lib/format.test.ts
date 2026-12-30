import { describe, expect, it } from "vitest";
import { formatMoney, formatNumber, formatPercent, parseAmount } from "./format";

// es-ES usa espacio de no ruptura antes de € y %. Normalizamos para comparar legibles.
const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("formatMoney", () => {
  it("formatea con dos decimales, separador de miles y símbolo €", () => {
    expect(plain(formatMoney(1234.5))).toBe("1.234,50 €");
    expect(plain(formatMoney(0))).toBe("0,00 €");
  });

  it("admite cero decimales", () => {
    expect(plain(formatMoney(1234, { decimals: 0 }))).toBe("1.234 €");
  });

  it("antepone el signo solo con signed y no lo pone al cero", () => {
    expect(plain(formatMoney(12, { signed: true }))).toBe("+12,00 €");
    expect(plain(formatMoney(0, { signed: true }))).toBe("0,00 €");
    expect(plain(formatMoney(-12.5))).toBe("-12,50 €");
  });

  it("no lanza con valores no finitos", () => {
    expect(formatMoney(Number.NaN)).toBe("—");
  });
});

describe("formatNumber y formatPercent", () => {
  it("formatNumber usa decimales fijos y miles", () => {
    expect(formatNumber(1234.5, 1)).toBe("1.234,5");
    expect(formatNumber(1000)).toBe("1.000");
  });

  it("formatPercent espera el porcentaje ya escalado", () => {
    expect(plain(formatPercent(12.5))).toBe("12,5 %");
    expect(plain(formatPercent(3, 2))).toBe("3,00 %");
  });
});

describe("parseAmount", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["1234.56", 1234.56],
    ["1,234.56", 1234.56],
    ["-12,5 €", -12.5],
    ["1.234", 1234],
    ["12.5", 12.5],
    ["3,5", 3.5],
    ["1.234.567", 1234567],
    ["1.234.567,89", 1234567.89],
    ["€ 1.000", 1000],
    ["+7", 7],
    ["0,5", 0.5],
    [",5", 0.5],
    ["1 234,56", 1234.56],
    ["1.2345", 1.2345],
  ])("lee %s como %s", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each(["", "-", "abc", "12-", "1,", "1.2.3", "12,5,6", "1,234.567.8", "1.2345.6", "12..5"])(
    "devuelve null para %s",
    (input) => {
      expect(parseAmount(input)).toBeNull();
    },
  );
});
