"use client";

import { CircleDot, ListChecks, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTable } from "@/lib/data/use-table";
import type { Row } from "@/lib/data/tables";
import { formatDate, todayStr } from "@/lib/dates";
import { WEDDING_MILESTONES, WEDDING_TASKS } from "@/lib/templates/wedding-tasks";
import { cn } from "@/lib/utils";
import { TaskForm } from "@/features/tasks/task-form";
import { TaskRow } from "@/features/tasks/task-row";
import { milestonePeriods, templateDueDate } from "./totals";

interface FormState {
  task?: Row<"tasks">;
  phase?: string;
  due?: string;
}

const byUrgency = (a: Row<"tasks">, b: Row<"tasks">) =>
  Number(a.status === "done") - Number(b.status === "done") ||
  (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
  a.position - b.position;

export function RoadmapTab({ weddingDate }: { weddingDate: string }) {
  const { rows, isLoading, error, createMany } = useTable("tasks");
  const [form, setForm] = useState<FormState | null>(null);
  const today = useMemo(() => todayStr(), []);
  const tasks = rows.filter((t) => t.project === "boda");

  if (isLoading) return <ListSkeleton rows={6} />;
  if (error) return <LoadError onRetry={() => window.location.reload()} />;

  const load = () => {
    createMany(
      WEDDING_TASKS.map((t, position) => {
        const months = WEDDING_MILESTONES.find((m) => m.id === t.phase)?.monthsBefore ?? 1;
        return {
          title: t.title,
          notes: t.notes ?? null,
          priority: t.priority,
          project: "boda" as const,
          visibility: "shared" as const,
          phase: t.phase,
          due_date: templateDueDate(weddingDate, months, today),
          position,
        };
      }),
    );
    toast.success("Plantilla cargada");
  };

  const periods = milestonePeriods(WEDDING_MILESTONES, weddingDate, today);
  const orphans = tasks.filter((t) => !WEDDING_MILESTONES.some((m) => m.id === t.phase));
  const sections = [
    ...periods.map((p) => ({
      id: p.milestone.id as string,
      label: p.milestone.label as string,
      range: `Del ${formatDate(p.start)} al ${formatDate(p.end)}`,
      start: p.start,
      current: p.current,
      list: tasks.filter((t) => t.phase === p.milestone.id).sort(byUrgency),
    })),
    ...(orphans.length
      ? [{ id: "none", label: "Sin hito", range: "", start: "", current: false, list: [...orphans].sort(byUrgency) }]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Estas tareas también aparecen en el calendario y en el tablero.</p>
        <Button onClick={() => setForm({})}>
          <Plus aria-hidden /> Añadir tarea
        </Button>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <EmptyState
            icon={ListChecks}
            title="La hoja de ruta está vacía"
            description="Cargad la plantilla: los pasos habituales de una boda, fechados según la vuestra."
            action={<Button onClick={load}>Cargar plantilla</Button>}
          />
        </Card>
      ) : (
        <Card className="px-3 sm:px-5">
          <ol>
            {sections.map((s) => {
              const done = s.list.filter((t) => t.status === "done").length;
              return (
                <li key={s.id} className="relative border-l pb-6 pl-4 last:pb-0" aria-current={s.current ? "step" : undefined}>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1.5 -left-[6.5px] size-3 rounded-full border-2",
                      s.current || (s.list.length > 0 && done === s.list.length) ? "border-boda bg-boda" : "border-input bg-popover",
                    )}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="flex flex-wrap items-center gap-x-2 font-semibold">
                        {s.label}
                        {s.current ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-boda/12 px-1.5 py-0.5 text-xs font-medium text-boda-ink">
                            <CircleDot className="size-3" aria-hidden /> Ahora
                          </span>
                        ) : null}
                      </h2>
                      {s.range ? <p className="nums text-xs text-muted-foreground">{s.range}</p> : null}
                    </div>
                    {s.id !== "none" ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Añadir tarea en ${s.label}`}
                        onClick={() => setForm({ phase: s.id, due: s.start < today ? today : s.start })}
                      >
                        <Plus aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                  {s.list.length ? (
                    <>
                      <div className="mt-2 flex items-center gap-3">
                        <Progress value={done} max={s.list.length} indicatorClassName="bg-boda" aria-label={`Progreso: ${s.label}`} />
                        <span className="nums shrink-0 text-xs text-muted-foreground">{done} de {s.list.length}</span>
                      </div>
                      <ul className="mt-1 -ml-4 divide-y">
                        {s.list.map((t) => (
                          <li key={t.id}>
                            <TaskRow task={t} onOpen={(task) => setForm({ task })} showProject={false} />
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Sin tareas.</p>
                  )}
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      <TaskForm
        open={form !== null}
        onOpenChange={(o) => !o && setForm(null)}
        task={form?.task}
        defaults={{ project: "boda", visibility: "shared", phase: form?.phase ?? null, due_date: form?.due ?? null }}
      />
    </div>
  );
}
