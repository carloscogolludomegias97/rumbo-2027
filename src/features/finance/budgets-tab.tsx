"use client";

import { AlertTriangle, CircleAlert, PiggyBank, Plus, Tags } from "lucide-react";
import { useState } from "react";
import { PersonalMark } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { formatMoney } from "@/lib/format";
import { BudgetForm } from "./budget-form";
import { budgetProgress } from "./budget-progress";
import { CategoryIcon } from "./category-icons";
import { inScope, type Scope } from "./helpers";

export function BudgetsTab({ scope, month, onCategories }: { scope: Scope; month: string; onCategories: () => void }) {
  const { rows: budgets } = useTable("budgets");
  const { rows: tx } = useTable("transactions");
  const { rows: categories } = useTable("categories");
  const [editing, setEditing] = useState<Row<"budgets"> | "new" | null>(null);

  const lines = budgetProgress(inScope(budgets, scope), tx, month)
    .map((l) => ({ ...l, category: categories.find((c) => c.id === l.budget.category_id) }))
    .sort((a, b) => b.spent / b.budget.monthly_amount - a.spent / a.budget.monthly_amount);
  const limit = lines.reduce((n, l) => n + l.budget.monthly_amount, 0);
  const spent = lines.reduce((n, l) => n + l.spent, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCategories}>
          <Tags aria-hidden /> Categorías
        </Button>
        <Button variant="outline" onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Añadir presupuesto
        </Button>
      </div>
      {lines.length === 0 ? (
        <Card>
          <EmptyState
            icon={PiggyBank}
            title="Sin presupuestos"
            description="Fija un tope mensual por categoría y te avisaremos al acercarte."
            action={<Button onClick={() => setEditing("new")}>Añadir presupuesto</Button>}
          />
        </Card>
      ) : (
        <Card className="gap-0 py-0 sm:py-0">
          <p className="border-b px-4 py-3 text-sm sm:px-5">
            Total del mes: <span className="nums font-semibold">{formatMoney(spent)}</span> de{" "}
            <span className="nums">{formatMoney(limit)}</span>
          </p>
          <ul className="divide-y">
            {lines.map(({ budget, category, spent, state, message }) => (
              <li key={budget.id}>
                <button type="button" onClick={() => setEditing(budget)} className="block w-full px-4 py-3 text-left hover:bg-accent sm:px-5">
                  <span className="flex items-center gap-2">
                    <CategoryIcon category={category} />
                    <span className="truncate font-medium">{category?.name ?? "Categoría"}</span>
                    <PersonalMark visibility={budget.visibility} />
                    <span className="nums ml-auto text-sm whitespace-nowrap">
                      {formatMoney(spent)} de {formatMoney(budget.monthly_amount)}
                    </span>
                  </span>
                  <Progress
                    className="mt-2"
                    value={spent}
                    max={budget.monthly_amount}
                    aria-label={`Gastado en ${category?.name ?? "la categoría"}`}
                    indicatorClassName={state === "over" ? "bg-destructive" : state === "warning" ? "bg-warning" : undefined}
                  />
                  <span
                    className={`nums mt-1.5 flex items-center gap-1.5 text-xs ${state === "over" ? "text-destructive" : state === "warning" ? "text-warning" : "text-muted-foreground"}`}
                  >
                    {state === "over" ? <CircleAlert className="size-3.5" aria-hidden /> : null}
                    {state === "warning" ? <AlertTriangle className="size-3.5" aria-hidden /> : null}
                    {message}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {editing ? (
        <BudgetForm
          key={editing === "new" ? "new" : editing.id}
          budget={editing === "new" ? undefined : editing}
          defaultVisibility={scope === "personal" ? "personal" : "shared"}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
