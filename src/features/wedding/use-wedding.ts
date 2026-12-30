"use client";

import { useMemo } from "react";
import { useTable } from "@/lib/data/use-table";
import { diffDays, todayStr } from "@/lib/dates";
import { computeTotals, unpaidByDate } from "./totals";

/** Datos de la boda con sus totales. `items` incluye los descartados; los totales no. */
export function useWedding() {
  const weddings = useTable("weddings");
  const itemsTable = useTable("wedding_items");
  const paymentsTable = useTable("wedding_payments");
  const today = useMemo(() => todayStr(), []);

  const wedding = weddings.rows[0] as (typeof weddings.rows)[number] | undefined;
  const items = itemsTable.rows;
  // Al borrar un proveedor sin red, sus pagos siguen en caché hasta sincronizar.
  const payments = useMemo(() => {
    const ids = new Set(items.map((i) => i.id));
    return paymentsTable.rows.filter((p) => ids.has(p.item_id));
  }, [items, paymentsTable.rows]);

  const budgetTotal = wedding?.budget_total ?? 0;
  const totals = useMemo(() => computeTotals(items, payments, budgetTotal), [items, payments, budgetTotal]);
  const upcomingPayments = useMemo(() => unpaidByDate(items, payments), [items, payments]);

  return {
    wedding,
    items,
    payments,
    totals,
    daysLeft: wedding ? diffDays(today, wedding.date) : null,
    upcomingPayments,
    isLoading: weddings.isLoading || itemsTable.isLoading || paymentsTable.isLoading,
    error: weddings.error ?? itemsTable.error ?? paymentsTable.error,
  };
}

export type WeddingData = ReturnType<typeof useWedding>;
