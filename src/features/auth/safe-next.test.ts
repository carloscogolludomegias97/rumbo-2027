import { expect, it } from "vitest";
import { safeNext } from "./safe-next";

it("sólo admite rutas internas", () => {
  expect(safeNext("/invitacion?codigo=AB")).toBe("/invitacion?codigo=AB");
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "evil", "", null]) expect(safeNext(bad)).toBe("/");
});
