"use client";

import { Plus } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Segmented } from "@/components/shared/controls";
import { ListSkeleton, LoadError, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { BudgetsTab } from "./budgets-tab";
import { CategoryManager } from "./category-manager";
import type { Scope } from "./helpers";
import { MonthSwitcher } from "./month-switcher";
import { MovementsTab } from "./movements-tab";
import { RecurringTab } from "./recurring-tab";
import { SplitTab } from "./split-tab";
import { SummaryTab } from "./summary-tab";
import { TransactionForm } from "./transaction-form";
import { WealthTab } from "./wealth-tab";

const VIEWS = {
  resumen: "Resumen",
  movimientos: "Movimientos",
  presupuestos: "Presupuestos",
  recurrentes: "Recurrentes",
  reparto: "Reparto",
  patrimonio: "Patrimonio",
} as const;
type View = keyof typeof VIEWS;

export function FinancePage() {
  return (
    <Suspense fallback={<ListSkeleton rows={5} />}>
      <Content />
    </Suspense>
  );
}

function Content() {
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get("vista");
  const view: View = param && Object.hasOwn(VIEWS, param) ? (param as View) : "resumen";
  const transactions = useTable("transactions");
  const categories = useTable("categories");
  const [scope, setScope] = useState<Scope>("all");
  const [month, setMonth] = useState(() => todayStr().slice(0, 7));
  const [period, setPeriod] = useState<"all" | "month">("all");
  const [form, setForm] = useState<{ tx?: Row<"transactions"> } | null>(null);
  const [managing, setManaging] = useState(false);

  const defaults = useMemo(() => (scope === "all" ? undefined : { visibility: scope }), [scope]);
  const add = () => setForm({});
  const openCategories = () => setManaging(true);
  const loading = transactions.isLoading || categories.isLoading;
  const error = transactions.error ?? categories.error;
  const usesMonth = view === "resumen" || view === "presupuestos" || (view === "reparto" && period === "month");

  return (
    <>
      <PageHeader
        title="Finanzas"
        actions={
          <Button onClick={add}>
            <Plus aria-hidden /> Añadir movimiento
          </Button>
        }
      />
      <Tabs value={view} onValueChange={(v) => router.replace(`${pathname}?vista=${v}`, { scroll: false })}>
        <TabsList aria-label="Secciones de finanzas">
          {Object.entries(VIEWS).map(([id, label]) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {view === "reparto" && !usesMonth ? null : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {view === "reparto" ? null : (
              <Segmented
                label="Ámbito"
                className="w-full sm:w-auto"
                value={scope}
                onChange={setScope}
                options={[
                  { value: "all", label: "Todo" },
                  { value: "personal", label: "Personal" },
                  { value: "shared", label: "Compartido" },
                ]}
              />
            )}
            {usesMonth ? <MonthSwitcher month={month} onChange={setMonth} /> : null}
          </div>
        )}
        <TabsContent value={view}>
          {loading ? (
            <ListSkeleton rows={5} />
          ) : error ? (
            <LoadError onRetry={() => window.location.reload()} />
          ) : view === "resumen" ? (
            <SummaryTab scope={scope} month={month} onAdd={add} />
          ) : view === "movimientos" ? (
            <MovementsTab scope={scope} onAdd={add} onEdit={(tx) => setForm({ tx })} onCategories={openCategories} />
          ) : view === "presupuestos" ? (
            <BudgetsTab scope={scope} month={month} onCategories={openCategories} />
          ) : view === "recurrentes" ? (
            <RecurringTab scope={scope} />
          ) : view === "reparto" ? (
            <SplitTab month={month} period={period} onPeriod={setPeriod} />
          ) : (
            <WealthTab scope={scope} />
          )}
        </TabsContent>
      </Tabs>
      <TransactionForm
        open={form !== null}
        onOpenChange={(o) => (o ? undefined : setForm(null))}
        transaction={form?.tx}
        defaults={defaults}
      />
      <CategoryManager open={managing} onOpenChange={setManaging} />
    </>
  );
}
