"use client";

import { Gem, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTable } from "@/lib/data/use-table";
import { formatMoney } from "@/lib/format";
import { WEDDING_CATEGORIES } from "@/lib/templates/wedding-tasks";
import { BudgetChart } from "./budget-chart";
import { BudgetOverview } from "./budget-overview";
import { groupByCategory } from "./categories";
import { ItemList } from "./item-list";
import type { Modal } from "./modal";
import { spreadBudget } from "./totals";
import type { WeddingData } from "./use-wedding";
import { WeddingDialogs } from "./wedding-dialogs";

export function BudgetTab({ data }: { data: WeddingData }) {
  const { createMany } = useTable("wedding_items");
  const [modal, setModal] = useState<Modal>(null);
  const { wedding, items, payments, totals } = data;
  const budget = wedding?.budget_total ?? 0;
  const groups = groupByCategory(items, payments);

  const spread = () => {
    createMany(
      spreadBudget(budget, WEDDING_CATEGORIES).map(({ category, budgeted }) => ({
        category: category.id,
        name: category.label,
        status: "idea",
        visibility: "shared" as const,
        budgeted,
      })),
    );
    toast.success("Presupuesto repartido");
  };

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Gem}
            title="Empezad por el presupuesto"
            description={`Repartid ${formatMoney(budget)} entre las categorías habituales y ajustad después cada una.`}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {budget > 0 ? <Button onClick={spread}>Repartir presupuesto</Button> : null}
                <Button variant="outline" onClick={() => setModal({ type: "item-new" })}>Añadir proveedor</Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <BudgetOverview totals={totals} budget={budget} guests={wedding?.guests ?? 0} />
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Proveedores</h2>
            <Button onClick={() => setModal({ type: "item-new" })}>
              <Plus aria-hidden /> Añadir proveedor
            </Button>
          </div>
          <ItemList
            groups={groups}
            payments={payments}
            onOpen={(id) => setModal({ type: "detail", id })}
            onAdd={(category) => setModal({ type: "item-new", category })}
          />
          <BudgetChart groups={groups} />
        </>
      )}
      <WeddingDialogs data={data} modal={modal} setModal={setModal} />
    </div>
  );
}
