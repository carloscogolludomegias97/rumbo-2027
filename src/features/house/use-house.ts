"use client";

import { useMemo } from "react";
import { useTable } from "@/lib/data/use-table";
import { houseBudget, houseProgress } from "@/lib/calc/house";
import { diffDays, todayStr } from "@/lib/dates";

/** Cifras de la compra, compartidas por /casa y el panel. */
export function useHouse() {
  const projects = useTable("house_projects");
  const contributionsTable = useTable("house_contributions");
  const paymentsTable = useTable("house_payments");

  const project = projects.rows[0];
  const contributions = contributionsTable.rows;
  const payments = paymentsTable.rows;
  const today = useMemo(() => todayStr(), []);

  const budget = useMemo(() => (project ? houseBudget(project) : null), [project]);
  /** Negativo si la fecha de entrega ya pasó. */
  const daysLeft = project ? diffDays(today, project.target_date) : 0;
  const progress = useMemo(
    () => (budget ? houseProgress(budget.totalNeeded, contributions, payments, Math.max(0, daysLeft)) : null),
    [budget, contributions, payments, daysLeft],
  );

  return {
    project,
    budget,
    progress,
    daysLeft,
    contributions,
    payments,
    isLoading: projects.isLoading || contributionsTable.isLoading || paymentsTable.isLoading,
    error: projects.error ?? contributionsTable.error ?? paymentsTable.error,
  };
}
