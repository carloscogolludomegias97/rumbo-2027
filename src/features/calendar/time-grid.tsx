"use client";

import { useCallback } from "react";
import { PROJECT_STYLES } from "@/components/shared/display";
import { Card } from "@/components/ui/card";
import { formatDate, type DateStr } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { EntryChip, type EntryHandlers } from "./agenda";
import { spanInDay, timeLabel, type Entry } from "./entries";
import { layoutColumns, weekdayIndex } from "./layout";

const HOUR = 48;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const HEADINGS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

interface Props extends EntryHandlers {
  days: DateStr[];
  entries: Map<DateStr, Entry[]>;
  today: DateStr;
  /** Minutos desde las 00:00, para la línea de «ahora». */
  now: number;
  onCreate: (day: DateStr, time?: string) => void;
  onShowDay: (day: DateStr) => void;
}

/** Rejilla horaria de escritorio para un día o una semana. */
export function TimeGrid({ days, entries, today, now, onOpen, onCreate, onShowDay }: Props) {
  // Al abrir, se ve a partir de las 7:00.
  const scrollToMorning = useCallback((node: HTMLDivElement | null) => {
    if (node) node.scrollTop = 7 * HOUR;
  }, []);
  const columns = { gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <Card className="gap-0 overflow-hidden py-0 sm:py-0">
      <div className="grid border-b" style={columns}>
        <div />
        {days.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => onShowDay(day)}
            aria-label={`Ver el ${formatDate(day, "long")}`}
            className={cn("nums border-l py-2 text-xs font-medium", day === today ? "text-primary" : "text-muted-foreground")}
          >
            {HEADINGS[weekdayIndex(day)]} {Number(day.slice(8))}
          </button>
        ))}
      </div>
      <div className="grid border-b" style={columns}>
        <div className="px-1 py-1 text-right text-[0.6875rem] text-muted-foreground">Día</div>
        {days.map((day) => (
          <div key={day} className="relative min-h-8 min-w-0 border-l p-0.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Nuevo evento de todo el día el ${formatDate(day, "long")}`}
              onClick={() => onCreate(day)}
              className="absolute inset-0 hover:bg-accent/50"
            />
            <div className="relative max-h-28 space-y-0.5 overflow-y-auto">
              {(entries.get(day) ?? [])
                .filter((e) => !e.time)
                .map((entry) => (
                  <EntryChip key={entry.key} entry={entry} onOpen={onOpen} />
                ))}
            </div>
          </div>
        ))}
      </div>
      <div ref={scrollToMorning} className="max-h-[65dvh] overflow-y-auto overscroll-contain">
        <div className="grid" style={{ ...columns, height: 24 * HOUR }}>
          <div aria-hidden>
            {HOURS.map((h) => (
              <div key={h} className="nums pr-1.5 text-right text-[0.6875rem] text-muted-foreground" style={{ height: HOUR }}>
                {h ? hourLabel(h) : ""}
              </div>
            ))}
          </div>
          {days.map((day) => {
            const list = entries.get(day) ?? [];
            const byKey = new Map(list.map((e) => [e.key, e]));
            const placed = layoutColumns(list.map((e) => spanInDay(e, day)).filter((s) => s !== null));
            return (
              <div key={day} className="relative min-w-0 border-l">
                {HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    tabIndex={-1}
                    aria-label={`Nuevo evento el ${formatDate(day)} a las ${hourLabel(h)}`}
                    onClick={(e) => {
                      const half = e.nativeEvent.offsetY > HOUR / 2 ? "30" : "00";
                      onCreate(day, `${String(h).padStart(2, "0")}:${half}`);
                    }}
                    className="block w-full border-b hover:bg-accent/50"
                    style={{ height: HOUR }}
                  />
                ))}
                {placed.map((p) => {
                  const entry = byKey.get(p.id);
                  if (!entry) return null;
                  const style = PROJECT_STYLES[entry.project];
                  const box = {
                    top: (p.start / 60) * HOUR,
                    height: (Math.min(p.end, 1440) - p.start) / 60 * HOUR - 1,
                    left: `${(p.column / p.columns) * 100}%`,
                    width: `${100 / p.columns}%`,
                  };
                  return (
                    <div key={p.id} className="absolute px-px" style={box}>
                      {entry.kind === "task" ? (
                        <EntryChip entry={entry} onOpen={onOpen} className="h-full border-l-2 bg-popover" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpen(entry)}
                          className={cn(
                            "block h-full w-full overflow-hidden rounded-md border-l-2 bg-popover text-left text-xs",
                            style.border,
                          )}
                        >
                          <span className={cn("block h-full px-1.5 py-0.5", style.soft, style.ink)}>
                            <span className="block truncate font-medium">{entry.title}</span>
                            <span className="nums block truncate">{timeLabel(entry)}</span>
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
                {day === today ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 border-t-2 border-destructive"
                    style={{ top: (now / 60) * HOUR }}
                    aria-hidden
                  >
                    <span className="absolute -top-[5px] -left-1 size-2 rounded-full bg-destructive" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
