"use client";

import { useState } from "react";
import { PROJECT_STYLES } from "@/components/shared/display";
import { Card } from "@/components/ui/card";
import { useIsDesktop } from "@/hooks/use-media";
import { formatDate, type DateStr } from "@/lib/dates";
import { PROJECT_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { EntryChip, type EntryHandlers } from "./agenda";
import { DayList } from "./day-list";
import type { Entry } from "./entries";

const HEADINGS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

interface Props extends EntryHandlers {
  days: DateStr[];
  entries: Map<DateStr, Entry[]>;
  cursor: DateStr;
  today: DateStr;
  onCreate: (day: DateStr) => void;
  onShowDay: (day: DateStr) => void;
}

export function MonthView({ days, entries, cursor, today, onOpen, onCreate, onShowDay }: Props) {
  const desktop = useIsDesktop();
  const [picked, setPicked] = useState<DateStr | null>(null);
  const month = cursor.slice(0, 7);
  // La selección solo vale mientras pertenezca al mes que se mira.
  const selected = picked?.startsWith(month) ? picked : today.startsWith(month) ? today : cursor;

  return (
    <div className="space-y-3">
      <Card className="gap-0 overflow-hidden py-0 sm:py-0">
        <div className="grid grid-cols-7 border-b text-center text-xs font-medium text-muted-foreground" aria-hidden>
          {HEADINGS.map((h) => (
            <div key={h} className="py-2">
              {h}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, i) => {
            const list = entries.get(day) ?? [];
            const outside = !day.startsWith(month);
            const number = (
              <span
                className={cn(
                  "nums flex size-6 items-center justify-center rounded-full text-xs",
                  outside && "text-muted-foreground",
                  day === today && "bg-primary font-semibold text-primary-foreground",
                )}
              >
                {Number(day.slice(8))}
              </span>
            );
            const border = cn("border-b border-l", i % 7 === 0 && "border-l-0", i >= days.length - 7 && "border-b-0");
            if (!desktop) {
              const projects = [...new Set(list.map((e) => e.project))];
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={day === selected}
                  aria-current={day === today ? "date" : undefined}
                  aria-label={`${formatDate(day, "long")}${projects.length ? `: ${list.length} en ${projects.map((p) => PROJECT_LABELS[p]).join(", ")}` : ""}`}
                  onClick={() => setPicked(day)}
                  className={cn("flex min-h-13 flex-col items-center gap-1 pt-1.5", border, day === selected && "bg-accent")}
                >
                  {number}
                  <span className="flex gap-0.5">
                    {projects.map((p) => (
                      <span key={p} className={cn("size-1.5 rounded-full", PROJECT_STYLES[p].bg)} />
                    ))}
                  </span>
                </button>
              );
            }
            return (
              <div key={day} className={cn("relative min-h-28 min-w-0 p-1", border)}>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Nuevo evento el ${formatDate(day, "long")}`}
                  onClick={() => onCreate(day)}
                  className="absolute inset-0 hover:bg-accent/50"
                />
                <div className="pointer-events-none relative space-y-0.5 *:pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => onShowDay(day)}
                    aria-current={day === today ? "date" : undefined}
                    aria-label={`Ver el ${formatDate(day, "long")}`}
                    className="flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {number}
                  </button>
                  {list.slice(0, 3).map((entry) => (
                    <EntryChip key={entry.key} entry={entry} onOpen={onOpen} />
                  ))}
                  {list.length > 3 ? (
                    <button type="button" onClick={() => onShowDay(day)} className="nums px-1.5 text-xs text-muted-foreground hover:text-foreground">
                      +{list.length - 3} más
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      {desktop ? null : <DayList days={[selected]} entries={entries} today={today} onOpen={onOpen} onCreate={onCreate} />}
    </div>
  );
}
