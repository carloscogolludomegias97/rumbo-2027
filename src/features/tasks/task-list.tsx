"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import type { DateStr } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { GROUPS, groupTasks, type Task } from "./logic";
import { TaskRow } from "./task-row";

const DONE_PAGE = 30;

export function TaskList({ tasks, today, onOpen }: { tasks: Task[]; today: DateStr; onOpen: (task: Task) => void }) {
  const groups = useMemo(() => groupTasks(tasks, today), [tasks, today]);
  const [showDone, setShowDone] = useState(false);
  const [doneLimit, setDoneLimit] = useState(DONE_PAGE);

  return (
    <div className="space-y-4">
      {GROUPS.map(({ id, label }) => {
        const items = groups[id];
        if (items.length === 0) return null;
        const collapsible = id === "done";
        const visible = collapsible ? (showDone ? items.slice(0, doneLimit) : []) : items;
        const heading = (
          <>
            <span className={cn(id === "overdue" && "text-destructive")}>{label}</span>
            <span className="nums font-normal text-muted-foreground">{items.length}</span>
          </>
        );
        return (
          <Card key={id} className="gap-1 py-2 sm:py-3">
            <h2 className="text-sm font-semibold">
              {collapsible ? (
                <button
                  type="button"
                  aria-expanded={showDone}
                  onClick={() => setShowDone((v) => !v)}
                  className="flex min-h-9 w-full items-center gap-2 px-4 text-left sm:px-5 pointer-coarse:min-h-11"
                >
                  {heading}
                  <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", showDone && "rotate-180")} aria-hidden />
                </button>
              ) : (
                <span className="flex min-h-9 items-center gap-2 px-4 sm:px-5">{heading}</span>
              )}
            </h2>
            {visible.length > 0 ? (
              <ul className="divide-y">
                <AnimatePresence initial={false}>
                  {visible.map((task) => (
                    <motion.li key={task.id} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                      <TaskRow task={task} onOpen={onOpen} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : null}
            {collapsible && showDone && items.length > doneLimit ? (
              <button type="button" onClick={() => setDoneLimit((n) => n + DONE_PAGE)} className="min-h-11 text-sm text-primary">
                Mostrar más
              </button>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
