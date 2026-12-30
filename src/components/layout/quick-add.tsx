"use client";

import { CalendarPlus, CircleCheck, ReceiptEuro, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-media";

const TaskForm = dynamic(() => import("@/features/tasks/task-form").then((m) => m.TaskForm));
const EventForm = dynamic(() => import("@/features/calendar/event-form").then((m) => m.EventForm));
const TransactionForm = dynamic(() => import("@/features/finance/transaction-form").then((m) => m.TransactionForm));

type Kind = "tarea" | "evento" | "gasto";
const OPTIONS: { kind: Kind; label: string; hint: string; icon: LucideIcon }[] = [
  { kind: "gasto", label: "Gasto o ingreso", hint: "Funciona sin conexión", icon: ReceiptEuro },
  { kind: "tarea", label: "Tarea", hint: "General, casa o boda", icon: CircleCheck },
  { kind: "evento", label: "Evento", hint: "Se envía a tu calendario", icon: CalendarPlus },
];

/** Menú «Añadir», disponible en toda la app y desde los accesos directos del icono. */
export function QuickAdd({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const desktop = useIsDesktop();
  const requested = useSearchParams().get("crear");
  const [form, setForm] = useState<Kind | null>(() => (OPTIONS.some((o) => o.kind === requested) ? (requested as Kind) : null));

  const list = (
    <div className="grid gap-1 pb-2">
      {OPTIONS.map(({ kind, label, hint, icon: Icon }) => (
        <button
          key={kind}
          onClick={() => {
            onOpenChange(false);
            setForm(kind);
          }}
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-accent"
        >
          <Icon className="size-5 text-primary" aria-hidden />
          <span>
            <span className="block font-medium">{label}</span>
            <span className="block text-sm text-muted-foreground">{hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
  const close = (o: boolean) => {
    if (!o) setForm(null);
  };
  return (
    <>
      {desktop ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Añadir</DialogTitle>
              <DialogDescription className="sr-only">Elige qué quieres añadir</DialogDescription>
            </DialogHeader>
            {list}
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent side="bottom">
            <SheetHeader>
              <SheetTitle>Añadir</SheetTitle>
              <SheetDescription className="sr-only">Elige qué quieres añadir</SheetDescription>
            </SheetHeader>
            <div className="px-2">{list}</div>
          </SheetContent>
        </Sheet>
      )}
      {form === "tarea" ? <TaskForm open onOpenChange={close} /> : null}
      {form === "evento" ? <EventForm open onOpenChange={close} /> : null}
      {form === "gasto" ? <TransactionForm open onOpenChange={close} /> : null}
    </>
  );
}
