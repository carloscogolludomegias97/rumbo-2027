import { WEDDING_CATEGORIES } from "@/lib/templates/wedding-tasks";
import type { Tables } from "@/lib/supabase/database.types";
import { computeTotals, isAlive, type PaymentLike } from "./totals";

/** Categorías con proveedores, en el orden de la plantilla; las descartadas, al final de cada una. */
export function groupByCategory(items: Tables<"wedding_items">[], payments: PaymentLike[]) {
  const known = WEDDING_CATEGORIES.map((c) => ({ id: c.id as string, label: c.label as string }));
  const extra = [...new Set(items.map((i) => i.category))]
    .filter((id) => !known.some((k) => k.id === id))
    .map((id) => ({ id, label: id }));
  return [...known, ...extra].flatMap((category) => {
    const list = items
      .filter((i) => i.category === category.id)
      .sort((a, b) => Number(!isAlive(a)) - Number(!isAlive(b)) || a.name.localeCompare(b.name, "es"));
    return list.length ? [{ ...category, items: list, totals: computeTotals(list, payments, 0) }] : [];
  });
}

export type CategoryGroup = ReturnType<typeof groupByCategory>[number];
