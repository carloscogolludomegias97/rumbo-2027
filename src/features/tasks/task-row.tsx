"use client";

import { CalendarDays, CircleAlert, ChevronsUp, ChevronUp } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { PersonalMark, ProjectBadge } from "@/components/shared/display";
import { Checkbox } from "@/components/ui/checkbox";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { formatDate, relativeDay, todayStr } from "@/lib/dates";
import { PRIORITY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useTaskActions } from "./use-task-actions";

/** Casilla que enseña el tachado un instante antes de que la tarea cambie de grupo. */
export function TaskCheckbox({
  task, onPending, className,
}: { task: Row<"tasks">; onPending?: (pending: boolean) => void; className?: string }) {
  const { toggle } = useTaskActions();
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const done = task.status === "done";

  const change = () => {
    if (done) return toggle(task);
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    onPending?.(true);
    window.setTimeout(() => {
      toggle(task);
      busy.current = false;
      setPending(false);
      onPending?.(false);
    }, 320);
  };

  return (
    <Checkbox
      className={className}
      checked={done || pending}
      onCheckedChange={change}
      aria-label={done ? `Marcar como pendiente: ${task.title}` : `Completar: ${task.title}`}
    />
  );
}

/** Fecha, prioridad, persona, etiquetas y visibilidad de una tarea. */
export function TaskMeta({ task, showProject = true }: { task: Row<"tasks">; showProject?: boolean }) {
  const { nameOf, partner } = useSession();
  const today = useMemo(() => todayStr(), []);
  const overdue = task.status !== "done" && task.due_date !== null && task.due_date < today;
  const PriorityIcon = task.priority === "urgent" ? ChevronsUp : ChevronUp;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
      {task.due_date ? (
        <span
          title={formatDate(task.due_date, "long")}
          className={cn("nums inline-flex items-center gap-1", overdue && "font-medium text-destructive")}
        >
          {overdue ? <CircleAlert className="size-3" aria-hidden /> : <CalendarDays className="size-3" aria-hidden />}
          {relativeDay(task.due_date, today)}
          {task.due_time ? ` ${task.due_time.slice(0, 5)}` : ""}
        </span>
      ) : null}
      {showProject ? <ProjectBadge project={task.project} /> : null}
      {task.priority === "high" || task.priority === "urgent" ? (
        <span
          className={cn(
            "inline-flex items-center gap-0.5 font-medium",
            task.priority === "urgent" ? "text-destructive" : "text-warning",
          )}
        >
          <PriorityIcon className="size-3.5" aria-hidden />
          {PRIORITY_LABELS[task.priority]}
        </span>
      ) : null}
      {partner ? <span>{nameOf(task.assignee_id)}</span> : null}
      {task.tags.map((tag) => (
        <span key={tag} className="max-w-32 truncate rounded-md bg-secondary px-1.5 py-0.5">
          {tag}
        </span>
      ))}
      <PersonalMark visibility={task.visibility} />
    </span>
  );
}

export function TaskRow({
  task, onOpen, showProject = true,
}: { task: Row<"tasks">; onOpen: (task: Row<"tasks">) => void; showProject?: boolean }) {
  const [pending, setPending] = useState(false);
  const struck = pending || task.status === "done";
  return (
    <div className="flex items-start gap-3 px-4 sm:px-5">
      <div className="flex h-11 shrink-0 items-center self-start pt-1">
        <TaskCheckbox task={task} onPending={setPending} />
      </div>
      <button
        type="button"
        onClick={() => onOpen(task)}
        className="min-w-0 flex-1 rounded-lg py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            "block text-sm font-medium break-words decoration-1 transition-colors",
            struck && "text-muted-foreground line-through",
          )}
        >
          {task.title}
        </span>
        <TaskMeta task={task} showProject={showProject} />
      </button>
    </div>
  );
}
