import { describe, expect, it } from "vitest";
import {
  addDaysStr,
  addMonthsStr,
  diffDays,
  formatDate,
  formatMonth,
  formatTime,
  monthKey,
  relativeDay,
  todayStr,
  toDateStr,
  zonedToUtc,
} from "./dates";

describe("todayStr y toDateStr", () => {
  it("usan la fecha de Madrid, no la UTC", () => {
    // 23:30 UTC del 27 de marzo ya son las 00:30 del 28 en Madrid.
    expect(todayStr(new Date("2027-03-27T23:30:00Z"))).toBe("2027-03-28");
    // 23:30 UTC del 31 de diciembre ya son las 00:30 del 1 de enero en Madrid (CET, UTC+1).
    expect(toDateStr(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(toDateStr(new Date("2026-12-31T22:30:00Z"))).toBe("2026-12-31");
  });
});

describe("zonedToUtc", () => {
  it("convierte la hora de pared de Madrid en instante UTC en invierno", () => {
    expect(zonedToUtc("2027-01-15", "18:30").toISOString()).toBe("2027-01-15T17:30:00.000Z");
  });

  it("aplica CEST el día del cambio a verano (28 de marzo de 2027)", () => {
    expect(zonedToUtc("2027-03-28", "00:00").toISOString()).toBe("2027-03-27T23:00:00.000Z");
    expect(zonedToUtc("2027-03-28", "03:00").toISOString()).toBe("2027-03-28T01:00:00.000Z");
  });

  it("aplica CET el día del cambio a invierno (31 de octubre de 2027)", () => {
    expect(zonedToUtc("2027-10-31", "00:00").toISOString()).toBe("2027-10-30T22:00:00.000Z");
    expect(zonedToUtc("2027-10-31", "12:00").toISOString()).toBe("2027-10-31T11:00:00.000Z");
  });

  it("no depende de la zona horaria de la máquina", () => {
    const previous = process.env.TZ;
    try {
      process.env.TZ = "America/New_York";
      expect(zonedToUtc("2027-03-28", "03:00").toISOString()).toBe("2027-03-28T01:00:00.000Z");
      expect(todayStr(new Date("2027-03-27T23:30:00Z"))).toBe("2027-03-28");
    } finally {
      process.env.TZ = previous;
    }
  });
});

describe("aritmética de fechas", () => {
  it("addDaysStr cruza el cambio de hora sin desplazar el día", () => {
    expect(addDaysStr("2027-03-27", 1)).toBe("2027-03-28");
    expect(addDaysStr("2027-10-30", 1)).toBe("2027-10-31");
    expect(addDaysStr("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("diffDays cuenta días enteros aunque la semana tenga 23 o 25 horas", () => {
    expect(diffDays("2027-03-27", "2027-03-28")).toBe(1);
    expect(diffDays("2027-10-28", "2027-10-31")).toBe(3);
    expect(diffDays("2027-03-05", "2027-03-01")).toBe(-4);
  });

  it("addMonthsStr sujeta el día al final de mes", () => {
    expect(addMonthsStr("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonthsStr("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonthsStr("2027-03-15", -4)).toBe("2026-11-15");
    expect(addMonthsStr("2027-12-15", 18)).toBe("2029-06-15");
  });

  it("monthKey devuelve AAAA-MM", () => {
    expect(monthKey("2027-03-05")).toBe("2027-03");
  });

  it("rechaza fechas inexistentes", () => {
    expect(() => addDaysStr("2027-02-30", 1)).toThrow(RangeError);
    expect(() => zonedToUtc("2027-13-01")).toThrow(RangeError);
  });
});

describe("formato", () => {
  it("formatDate en los tres estilos", () => {
    expect(formatDate("2027-03-03", "short")).toBe("3 mar");
    expect(formatDate("2027-03-03")).toBe("3 mar 2027");
    expect(formatDate("2027-03-03", "long")).toBe("miércoles, 3 de marzo de 2027");
  });

  it("formatMonth", () => {
    expect(formatMonth("2027-03")).toBe("marzo de 2027");
    expect(() => formatMonth("2027-13")).toThrow(RangeError);
  });

  it("formatTime en hora de Madrid", () => {
    expect(formatTime(new Date("2027-07-01T16:30:00Z"))).toBe("18:30");
    expect(formatTime(new Date("2027-01-01T17:05:00Z"))).toBe("18:05");
  });

  it("relativeDay", () => {
    const today = "2027-03-28";
    expect(relativeDay("2027-03-28", today)).toBe("Hoy");
    expect(relativeDay("2027-03-29", today)).toBe("Mañana");
    expect(relativeDay("2027-03-27", today)).toBe("Ayer");
    expect(relativeDay("2027-04-02", today)).toBe("En 5 días");
    expect(relativeDay("2027-03-25", today)).toBe("Hace 3 días");
    expect(relativeDay("2027-10-31", "2027-10-30")).toBe("Mañana");
  });
});
