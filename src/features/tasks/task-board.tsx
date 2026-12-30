"use client";

import { ArrowDown, ArrowUp, Ellipsis } from "lucide-react";
import { useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { STATUS_LABELS } from "@/lib/labels";
import type { Enums } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { columnOf, planMove, type Task } from "./logic";
import { TaskMeta } from "./task-row";
import { useTaskActions } from "./use-task-actions";

type Status = Enums<"task_status">;
const STATUSES: Status[] = ["todo", "doing", "done"];
const DRAG_TYPE = "application/x-rumbo-task";

interface Target {
  status: Status;
  beforeId: string | null;
}

export function TaskBoard({ tasks, allTasks, onOpen }: { tasks: Task[]; allTasks: Task[]; onOpen: (task: Task) => void }) {
  const { setStatus, update } = useTaskActions();
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(null);

  // Las posiciones se calculan sobre la columna completa, no sobre la filtrada.
  const move = (task: Task, status: Status, beforeId: string | null) => {
    if (beforeId === task.id) return;
    const plan = planMove(columnOf(allTasks, status), task.id, beforeId);
    for (const other of plan.renumber) update(other.id, { position: other.position });
    setStatus(task, status, plan.position);
  };

  const reset = () => {
    setDragging(null);
    setTarget(null);
  };

  const over = (e: DragEvent, status: Status, beforeId: string | null) => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.stopPropagation();
    if (target?.status !== status || target.beforeId !== beforeId) setTarget({ status, beforeId });
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const task = allTasks.find((t) => t.id === e.dataTransfer.getData(DRAG_TYPE));
    if (task && target) move(task, target.status, target.beforeId);
    reset();
  };

  return (
    <div className="-mx-4 flex snap-x snap-mandatory scrollbar-none gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
      {STATUSES.map((status) => {
        const column = columnOf(tasks, status);
        return (
          <Card
            key={status}
            onDragOver={(e) => over(e, status, null)}
            onDrop={drop}
            className={cn(
              "w-[85%] shrink-0 snap-center gap-2 py-3 sm:w-[60%] md:w-auto",
              target?.status === status && "ring-2 ring-ring/50",
            )}
          >
            <h2 className="flex items-center gap-2 px-3 text-sm font-semibold">
              {STATUS_LABELS[status]}
              <span className="nums font-normal text-muted-foreground">{column.length}</span>
            </h2>
            <ul className="min-h-24 space-y-2 px-2">
              {column.map((task, i) => (
                <li
                  key={task.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG_TYPE, task.id);
                    e.dataTransfer.effectAllowed = "move";
                    setDragging(task.id);
                  }}
                  onDragEnd={reset}
                  onDragOver={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    const after = e.clientY > box.top + box.height / 2;
                    over(e, status, after ? (column[i + 1]?.id ?? null) : task.id);
                  }}
                  onDrop={drop}
                  className={cn(
                    "flex items-start gap-1 rounded-xl border bg-popover pl-3 md:cursor-grab",
                    dragging === task.id && "opacity-40",
                    target?.status === status && target.beforeId === task.id && "border-t-2 border-t-ring",
                  )}
                >
                  <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 py-2.5 text-left">
                    <span
                      className={cn(
                        "block text-sm font-medium break-words",
                        status === "done" && "text-muted-foreground line-through",
                      )}
                    >
                      {task.title}
                    </span>
                    <TaskMeta task={task} />
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Mover ${task.title}`}>
                        <Ellipsis aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Mover a…</DropdownMenuLabel>
                      {STATUSES.filter((s) => s !== status).map((s) => (
                        <DropdownMenuItem key={s} onSelect={() => move(task, s, null)}>
                          {STATUS_LABELS[s]}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem disabled={i === 0} onSelect={() => move(task, status, column[i - 1].id)}>
                        <ArrowUp aria-hidden /> Subir
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={i === column.length - 1}
                        onSelect={() => move(column[i + 1], status, task.id)}
                      >
                        <ArrowDown aria-hidden /> Bajar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
