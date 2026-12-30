"use client";

import { ChevronRight, Lock, MapPin, Repeat } from "lucide-react";
import Link from "next/link";
import { Money, PersonalMark, PROJECT_STYLES, ProjectBadge } from "@/components/shared/display";
import { TaskCheckbox } from "@/features/tasks/task-row";
import { cn } from "@/lib/utils";
import { timeLabel, type Entry } from "./entries";

export interface EntryHandlers {
  onOpen: (entry: Entry) => void;
}

/** Bloque compacto de una entrada para las rejillas de mes y semana. */
export function EntryChip({ entry, onOpen, className }: EntryHandlers & { entry: Entry; className?: string }) {
  const style = PROJECT_STYLES[entry.project];
  const time = entry.time ? timeLabel(entry)?.slice(0, 5) : null;
  const classes = cn(
    "flex w-full min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-left text-xs",
    style.soft,
    style.ink,
    entry.kind === "task" && entry.task.status === "done" && "line-through opacity-60",
    className,
  );
  const content = (
    <>
      {time ? <span className="nums shrink-0">{time}</span> : null}
      <span className="truncate font-medium">{entry.title}</span>
      {entry.visibility === "personal" ? <Lock className="ml-auto size-2.5 shrink-0" aria-label="Personal" /> : null}
    </>
  );
  if (entry.kind === "payment") {
    return (
      <Link href={entry.href} className={classes} title={`Pago pendiente: ${entry.title}`}>
        {content}
      </Link>
    );
  }
  if (entry.kind === "task") {
    return (
      <div className={classes}>
        <TaskCheckbox task={entry.task} className="size-3.5 rounded-sm after:-inset-1" />
        <button type="button" onClick={() => onOpen(entry)} className="flex min-w-0 flex-1 items-center gap-1 text-left">
          {content}
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => onOpen(entry)} className={classes} title={entry.title}>
      {content}
    </button>
  );
}

/** Lista de un día. */
export function Agenda({ entries, onOpen }: EntryHandlers & { entries: Entry[] }) {
  return (
    <ul className="divide-y">
      {entries.map((entry) => {
        const style = PROJECT_STYLES[entry.project];
        const done = entry.kind === "task" && entry.task.status === "done";
        const body = (
          <>
            <span className={cn("block text-sm font-medium break-words", done && "text-muted-foreground line-through")}>
              {entry.title}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              <span className="nums">{timeLabel(entry) ?? "Todo el día"}</span>
              <ProjectBadge project={entry.project} />
              {entry.kind === "task" ? <span>Tarea</span> : null}
              {entry.kind === "payment" ? (
                <span>
                  Pago pendiente de <Money value={entry.amount} />
                </span>
              ) : null}
              {entry.kind === "event" && entry.occurrence.event.location ? (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="size-3 shrink-0" aria-hidden />
                  <span className="truncate">{entry.occurrence.event.location}</span>
                </span>
              ) : null}
              {entry.kind === "event" && entry.occurrence.event.rrule ? (
                <Repeat className="size-3" aria-label="Se repite" />
              ) : null}
              <PersonalMark visibility={entry.visibility} />
            </span>
          </>
        );
        const main = "min-w-0 flex-1 py-2.5 text-left";
        return (
          <li key={entry.key} className="flex min-h-14 items-center gap-3 px-4 sm:px-5">
            <span className={cn("h-8 w-1 shrink-0 rounded-full", style.bg)} aria-hidden />
            {entry.kind === "task" ? <TaskCheckbox task={entry.task} /> : null}
            {entry.kind === "payment" ? (
              <Link href={entry.href} className={cn(main, "flex items-center gap-2")}>
                <span className="min-w-0 flex-1">{body}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            ) : (
              <button type="button" onClick={() => onOpen(entry)} className={main}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
