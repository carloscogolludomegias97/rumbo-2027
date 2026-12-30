"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, type DateStr } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Agenda, type EntryHandlers } from "./agenda";
import type { Entry } from "./entries";
import { capitalize } from "./layout";

/** Agenda de uno o varios días (móvil). */
export function DayList({
  days, entries, today, onOpen, onCreate,
}: EntryHandlers & {
  days: DateStr[];
  entries: Map<DateStr, Entry[]>;
  today: DateStr;
  onCreate: (day: DateStr) => void;
}) {
  return (
    <div className="space-y-3">
      {days.map((day) => {
        const list = entries.get(day) ?? [];
        const label = capitalize(formatDate(day, "long").replace(/ de \d{4}$/, ""));
        return (
          <Card key={day} className="gap-1 py-2">
            <div className="flex items-center gap-2 pr-2 pl-4">
              <h3 className={cn("min-w-0 flex-1 text-sm font-semibold", day === today && "text-primary")}>
                {day === today ? `Hoy, ${label.toLocaleLowerCase("es")}` : label}
              </h3>
              <Button variant="ghost" size="icon" aria-label={`Nuevo evento el ${formatDate(day)}`} onClick={() => onCreate(day)}>
                <Plus aria-hidden />
              </Button>
            </div>
            {list.length > 0 ? (
              <Agenda entries={list} onOpen={onOpen} />
            ) : (
              <p className="px-4 pb-2 text-sm text-muted-foreground">Nada previsto</p>
            )}
          </Card>
        );
      })}
    </div>
  );
}
