"use client";

import { Pencil } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { LoadError, ListSkeleton, PageHeader } from "@/components/shared/page";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, formatDate } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { WEDDING_TASKS } from "@/lib/templates/wedding-tasks";
import { toast } from "sonner";
import { BudgetTab } from "./budget-tab";
import { PaymentsTab } from "./payments-tab";
import { RoadmapTab } from "./roadmap-tab";
import { dateShift, shiftableTasks } from "./totals";
import { useWedding } from "./use-wedding";
import { WeddingForm } from "./wedding-form";

const TABS = { presupuesto: "Presupuesto", pagos: "Pagos", ruta: "Hoja de ruta" } as const;
type TabId = keyof typeof TABS;

const TEMPLATE_TITLES: ReadonlySet<string> = new Set(WEDDING_TASKS.map((t) => t.title));

export function WeddingView() {
  return (
    <Suspense fallback={<ListSkeleton rows={5} />}>
      <WeddingContent />
    </Suspense>
  );
}

function countdown(days: number) {
  if (days > 1) return `Faltan ${formatNumber(days)} días`;
  if (days === 1) return "Es mañana";
  if (days === 0) return "Es hoy";
  return `Fue hace ${formatNumber(-days)} días`;
}

function WeddingContent() {
  const data = useWedding();
  const tasks = useTable("tasks");
  const param = useSearchParams().get("vista");
  const tab: TabId = param && param in TABS ? (param as TabId) : "presupuesto";
  const [editing, setEditing] = useState(false);
  const [shift, setShift] = useState<number | null>(null);
  const { wedding, daysLeft } = data;

  const pending = shiftableTasks(tasks.rows, TEMPLATE_TITLES);

  if (data.isLoading) return <ListSkeleton rows={6} />;
  if (!wedding || data.error) return <LoadError onRetry={() => window.location.reload()} />;

  const moveTasks = (days: number) => {
    for (const t of pending) if (t.due_date) tasks.update(t.id, { due_date: addDaysStr(t.due_date, days) });
    toast.success("Tareas movidas");
  };

  return (
    <>
      <PageHeader
        title="Nuestra boda"
        description={
          <>
            <span className="nums block first-letter:capitalize">{formatDate(wedding.date, "long")}</span>
            <span className="nums mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5">
              <span className="font-medium text-boda-ink">{countdown(daysLeft ?? 0)}</span>
              <span>{wedding.venue || "Lugar por decidir"}</span>
              <span>{formatNumber(wedding.guests)} invitados</span>
            </span>
          </>
        }
        actions={
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil aria-hidden /> Editar boda
          </Button>
        }
      />

      <Tabs
        value={tab}
        // replaceState mantiene la página estática y funciona sin conexión.
        onValueChange={(v) => window.history.replaceState(null, "", `?vista=${v}`)}
      >
        <TabsList className="w-full sm:w-fit">
          {Object.entries(TABS).map(([id, label]) => (
            <TabsTrigger key={id} value={id}>{label}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="presupuesto"><BudgetTab data={data} /></TabsContent>
        <TabsContent value="pagos"><PaymentsTab data={data} /></TabsContent>
        <TabsContent value="ruta"><RoadmapTab weddingDate={wedding.date} /></TabsContent>
      </Tabs>

      {editing ? (
        <WeddingForm
          wedding={wedding}
          onClose={() => setEditing(false)}
          onSaved={(newDate) => {
            const days = dateShift(wedding.date, newDate);
            if (days !== 0 && pending.length > 0) setShift(days);
          }}
        />
      ) : null}

      <AlertDialog open={shift !== null} onOpenChange={(open) => !open && setShift(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Mover también las tareas?</AlertDialogTitle>
            <AlertDialogDescription>
              La boda se ha {(shift ?? 0) > 0 ? "retrasado" : "adelantado"} {formatNumber(Math.abs(shift ?? 0))} días. Hay{" "}
              {pending.length} tareas de la plantilla sin hacer que puedes mover los mismos días.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Dejar como están</AlertDialogCancel>
            <AlertDialogAction onClick={() => shift !== null && moveTasks(shift)}>Mover tareas</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
