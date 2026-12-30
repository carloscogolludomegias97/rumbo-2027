import { describe, expect, it } from "vitest";
import { createCategorizer } from "./categorize";
import { detectDelimiter, detectHeaderRow, guessMapping } from "./detect";
import { findDuplicates, hashKeys, sha256Hex } from "./duplicates";
import { parseCellAmount, parseDate, parseRows } from "./parse";
import { decodeText, readStatement } from "./read-file";
import type { Grid } from "./types";

const statement: Grid = [
  ["Cuenta: ES00 0000"],
  ["Titular", "Persona de ejemplo"],
  [""],
  ["Fecha operación", "Fecha valor", "Concepto", "Importe", "Saldo"],
  ["03/01/2027", "04/01/2027", "COMPRA MERCADONA VALENCIA", "-1.234,56", "2.000,00"],
  ["05/01/2027", "05/01/2027", "Nómina enero", "2.100,00 €", "4.100,00"],
  ["", "", "Saldo final", "", "4.100,00"],
];

describe("fechas e importes", () => {
  it("lee formatos españoles sin desplazar el día", () => {
    expect(parseDate("31/12/2027", "DD/MM/YYYY")).toBe("2027-12-31");
    expect(parseDate("1-2-27", "DD/MM/YY")).toBe("2027-02-01");
    expect(parseDate("12/31/2027", "MM/DD/YYYY")).toBe("2027-12-31");
    expect(parseDate("31/02/2027", "DD/MM/YYYY")).toBeNull();
  });
  it("lee importes con signo al final, paréntesis y moneda", () => {
    expect(parseCellAmount("-1.234,56 EUR")).toBe(-1234.56);
    expect(parseCellAmount("12,50-")).toBe(-12.5);
    expect(parseCellAmount("(3,00)")).toBe(-3);
  });
});

describe("extracto con preámbulo", () => {
  it("encuentra la cabecera y las columnas", () => {
    expect(detectHeaderRow(statement)).toBe(3);
    expect(guessMapping(statement, 3)).toMatchObject({ date: 0, description: 2, amount: 3, balance: 4, dateFormat: "DD/MM/YYYY" });
  });
  it("no descarta filas sin avisar", () => {
    const { rows, errors } = parseRows(statement, 3, guessMapping(statement, 3));
    expect(rows.map((r) => [r.date, r.kind, r.amount])).toEqual([
      ["2027-01-03", "expense", 1234.56],
      ["2027-01-05", "income", 2100],
    ]);
    expect(errors).toEqual([expect.objectContaining({ line: 7, reason: "La fecha no se entiende" })]);
  });
  it("invierte el signo", () => {
    const { rows } = parseRows(statement, 3, { ...guessMapping(statement, 3), invert: true });
    expect(rows[0].kind).toBe("income");
  });
  it("admite columnas de cargo y abono", () => {
    const grid: Grid = [
      ["Fecha", "Descripción", "Cargo", "Abono"],
      ["01/03/2027", "Recibo luz", "45,10", ""],
      ["02/03/2027", "Bizum", "", "20"],
      ["02/03/2027", "Raro", "1", "1"],
    ];
    const mapping = guessMapping(grid, detectHeaderRow(grid));
    expect(mapping).toMatchObject({ amount: null, debit: 2, credit: 3 });
    const { rows, errors } = parseRows(grid, 0, mapping);
    expect(rows.map((r) => [r.kind, r.amount])).toEqual([["expense", 45.1], ["income", 20]]);
    expect(errors[0].reason).toBe("Tiene cargo y abono a la vez");
  });
});

describe("archivo", () => {
  it("detecta el punto y coma aunque haya comas decimales", () => {
    expect(detectDelimiter("Banco\nFecha;Concepto;Importe\n01/01/2027;a;-1,50\n02/01/2027;b;2,00")).toBe(";");
    expect(detectDelimiter("date,description,amount\n2027-01-01,a,1.50")).toBe(",");
  });
  it("recurre a windows-1252", () => {
    expect(decodeText(new Uint8Array([0x4e, 0xf3, 0x6d]).buffer)).toBe("Nóm");
  });
  it("lee las fechas de Excel sin moverlas", async () => {
    const XLSX = await import("xlsx");
    const sheet = XLSX.utils.aoa_to_sheet([["Fecha", "Importe"]]);
    sheet.A2 = { t: "n", v: 46388, z: "dd/mm/yyyy" };
    sheet.B2 = { t: "n", v: -5 };
    sheet["!ref"] = "A1:B2";
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Hoja");
    const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const grid = await readStatement(new File([bytes], "extracto.xlsx"));
    expect(grid[1]).toEqual(["2027-01-01", -5]);
  });
  it("rechaza archivos de más de 5 MB", async () => {
    await expect(readStatement(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "a.csv"))).rejects.toThrow("5 MB");
  });
});

describe("categorías", () => {
  const categories = [
    { id: "transporte", kind: "expense" as const, keywords: ["uber"] },
    { id: "restaurantes", kind: "expense" as const, keywords: ["uber eats", "bar"] },
    { id: "super", kind: "expense" as const, keywords: ["mercadona"] },
  ];
  it("casa palabras completas, la más larga primero", () => {
    const categorize = createCategorizer(categories, []);
    expect(categorize("PAGO UBER EATS", "expense")).toBe("restaurantes");
    expect(categorize("Barcelona Activa", "expense")).toBeNull();
    expect(categorize("Mercadona", "income")).toBeNull();
  });
  it("aprende de movimientos anteriores", () => {
    const categorize = createCategorizer(categories, [
      { description: "Compra Mercadoná", kind: "expense", category_id: "restaurantes", date: "2027-01-01" },
    ]);
    expect(categorize("compra mercadona", "expense")).toBe("restaurantes");
  });
});

describe("duplicados", () => {
  const row = { line: 2, date: "2027-01-10", amount: 3, kind: "expense" as const, description: "Café" };

  it("distingue repeticiones dentro del archivo", async () => {
    const keys = hashKeys([row, row]);
    expect(keys).toEqual(["2027-01-10|-3.00|cafe|0", "2027-01-10|-3.00|cafe|1"]);
    expect(await sha256Hex(keys[0])).toMatch(/^[0-9a-f]{64}$/);
  });
  it("marca exactos por hash propio y posibles por fecha e importe", () => {
    const base = { kind: "expense" as const, amount: 3, created_by: "yo" };
    const existing = [
      { ...base, date: "2027-01-10", import_hash: "h0" },
      { ...base, date: "2027-01-11", import_hash: null },
    ];
    expect(findDuplicates([row, row, row], ["h0", "h1", "h2"], existing, "yo")).toEqual(["duplicate", "possible", null]);
    expect(findDuplicates([row], ["h0"], existing, "otra")).toEqual(["possible"]);
  });
});
