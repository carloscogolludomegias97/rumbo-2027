"use client";

import { Check, ListChecks, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TaskForm } from "@/features/tasks/task-form";
import { TaskRow } from "@/features/tasks/task-row";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, addMonthsStr, todayStr } from "@/lib/dates";
import { HOUSE_PHASES, HOUSE_TASKS } from "@/lib/templates/house-tasks";
import { cn } from "@/lib/utils";

type Editing = { task?: Row<"tasks">; phase?: string } | null;

const OTHER = { id: "otras", label: "Sin fase" };

export function TramitesTab({ targetDate }: { targetDate: string }) {
  const { rows, isLoading, error, createMany } = useTable("tasks");
  const [editing, setEditing] = useState<Editing>(null);

  const phases = useMemo(() => {
    const casa = rows
      .filter((t) => t.project === "casa")
      .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.position - b.position);
    const known = new Set<string>(HOUSE_PHASES.map((p) => p.id));
    const loose = casa.filter((t) => !t.phase || !known.has(t.phase));
    const list: { id: string; label: string; tasks: Row<"tasks">[] }[] = HOUSE_PHASES.map((p) => ({
      id: p.id,
      label: p.label,
      tasks: casa.filter((t) => t.phase === p.id),
    }));
    if (loose.length > 0) list.push({ ...OTHER, tasks: loose });
    return list;
  }, [rows]);

  const total = phases.reduce((n, p) => n + p.tasks.length, 0);
  const done = phases.reduce((n, p) => n + p.tasks.filter((t) => t.status === "done").length, 0);

  const loadTemplate = () => {
    const today = todayStr();
    createMany(
      HOUSE_TASKS.map((t, position) => {
        const due = addMonthsStr(targetDate, -t.monthsBefore);
        return {
          title: t.title,
          notes: t.notes ?? null,
          priority: t.priority,
          phase: t.phase,
          project: "casa" as const,
          visibility: "shared" as const,
          due_date: due < today ? addDaysStr(today, 7) : due,
          position,
        };
      }),
    );
    toast.success("Plantilla cargada");
  };

  if (isLoading) return <ListSkeleton />;
  if (error) return <LoadError />;

  return (
    <div className="space-y-4">
      {total === 0 ? (
        <Card>
          <EmptyState
            icon={ListChecks}
            title="Aún no hay trámites"
            description="Carga la lista habitual de una compra sobre plano, con fechas calculadas desde la entrega de llaves."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={loadTemplate}>Cargar plantilla</Button>
                <Button variant="secondary" onClick={() => setEditing({})}><Plus aria-hidden /> Añadir tarea</Button>
              </div>
            }
          />
        </Card>
      ) : (
        <Card className="gap-0">
          <p className="nums px-4 pb-3 text-sm text-muted-foreground sm:px-5">{done} de {total} trámites hechos</p>
          <ol>
            {phases.map((phase, i) => {
              const finished = phase.tasks.filter((t) => t.status === "done").length;
              const complete = phase.tasks.length > 0 && finished === phase.tasks.length;
              return (
                <li key={phase.id} className="border-t pt-3 pb-1">
                  <div className="flex items-center gap-3 px-4 sm:px-5">
                    <span
                      className={cn(
                        "nums flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        complete ? "bg-success/15 text-success" : "bg-casa/12 text-casa-ink",
                      )}
                    >
                      {complete ? <Check className="size-4" aria-label="Fase completada" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="font-semibold">{phase.label}</h2>
                        <span className="nums shrink-0 text-xs text-muted-foreground">{finished} de {phase.tasks.length}</span>
                      </div>
                      <Progress
                        className="mt-1.5"
                        aria-label={`Avance de ${phase.label}`}
                        value={phase.tasks.length ? (finished / phase.tasks.length) * 100 : 0}
                      />
                    </div>
                  </div>
                  {phase.tasks.length > 0 ? (
                    <ul className="mt-1">
                      {phase.tasks.map((t) => (
                        <li key={t.id}>
                          <TaskRow task={t} showProject={false} onOpen={(task) => setEditing({ task })} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {phase.id !== OTHER.id ? (
                    <div className="px-4 sm:px-5">
                      <Button variant="ghost" size="sm" onClick={() => setEditing({ phase: phase.id })}>
                        <Plus aria-hidden /> Añadir tarea
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </Card>
      )}
      <TaskForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        task={editing?.task}
        defaults={{ project: "casa", visibility: "shared", phase: editing?.phase ?? null }}
      />
    </div>
  );
}
