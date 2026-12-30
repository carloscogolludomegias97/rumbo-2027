"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Segmented } from "@/components/shared/controls";
import { ListSkeleton, LoadError, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/features/tasks/filter-select";
import { TaskForm } from "@/features/tasks/task-form";
import { useStored } from "@/features/tasks/use-stored";
import { useIsDesktop } from "@/hooks/use-media";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, formatTime, todayStr, zonedToUtc, type DateStr } from "@/lib/dates";
import { PROJECT_LABELS, VISIBILITY_LABELS } from "@/lib/labels";
import type { EventInput } from "@/lib/schemas/tasks";
import type { Enums } from "@/lib/supabase/database.types";
import { DayList } from "./day-list";
import { buildEntries, type CalendarFilters, type Entry } from "./entries";
import { EventForm } from "./event-form";
import { CALENDAR_VIEWS, periodTitle, step, visibleDays } from "./layout";
import { MonthView } from "./month-view";
import { TimeGrid } from "./time-grid";
import { useNow } from "./use-now";
import { useShortcuts } from "./use-shortcuts";

type Editing =
  | { type: "event"; id?: string; occurrenceStart?: Date; defaults?: Partial<EventInput> }
  | { type: "task"; id: string }
  | null;

export function CalendarPage() {
  const desktop = useIsDesktop();
  const events = useTable("events");
  const tasks = useTable("tasks");
  const house = useTable("house_payments");
  const wedding = useTable("wedding_payments");
  const [stored, setView] = useStored("rumbo:vista-calendario", CALENDAR_VIEWS);
  const view = stored ?? (desktop ? "mes" : "dia");
  const instant = useNow();
  const today = todayStr(instant);
  const [chosen, setCursor] = useState<DateStr | null>(null);
  // Sin elegir fecha, el calendario sigue a «hoy».
  const cursor = chosen ?? today;
  const [filters, setFilters] = useState<CalendarFilters>({ project: "all", visibility: "all" });
  const [editing, setEditing] = useState<Editing>(null);

  const days = useMemo(() => visibleDays(view, cursor), [view, cursor]);
  const entries = useMemo(
    () => buildEntries({ events: events.rows, tasks: tasks.rows, house: house.rows, wedding: wedding.rows }, days, filters),
    [events.rows, tasks.rows, house.rows, wedding.rows, days, filters],
  );

  const shortcuts = useMemo(
    () => ({
      ArrowLeft: () => setCursor(step(view, cursor, -1)),
      ArrowRight: () => setCursor(step(view, cursor, 1)),
      t: () => setCursor(null),
      d: () => setView("dia"),
      s: () => setView("semana"),
      m: () => setView("mes"),
    }),
    [view, cursor, setView],
  );
  useShortcuts(shortcuts);

  const open = (entry: Entry) => {
    if (entry.kind === "task") setEditing({ type: "task", id: entry.task.id });
    if (entry.kind === "event") {
      setEditing({ type: "event", id: entry.occurrence.event.id, occurrenceStart: entry.occurrence.start });
    }
  };
  /** Sin hora: en rejilla horaria es de todo el día; en el resto, a las 10:00. */
  const create = (day: DateStr, time?: string) => {
    const allDay = !time && view !== "mes" && desktop;
    const starts_at = zonedToUtc(day, allDay ? "00:00" : (time ?? "10:00"));
    setEditing({
      type: "event",
      defaults: {
        starts_at,
        ends_at: allDay ? zonedToUtc(addDaysStr(day, 1)) : new Date(starts_at.getTime() + 3_600_000),
        all_day: allDay,
        project: filters.project === "all" ? undefined : filters.project,
      },
    });
  };
  const showDay = (day: DateStr) => {
    setCursor(day);
    setView("dia");
  };
  const [hours, mins] = formatTime(instant).split(":").map(Number);
  const loading = events.isLoading || tasks.isLoading;
  const failed = events.error ?? tasks.error;
  const close = (o: boolean) => {
    if (!o) setEditing(null);
  };

  return (
    <>
      <PageHeader
        title="Calendario"
        actions={
          <Button
            onClick={() => {
              // Hoy se propone la siguiente hora en punto; otro día, las 10:00.
              if (cursor !== today) return create(cursor, "10:00");
              setEditing({ type: "event", defaults: { project: filters.project === "all" ? undefined : filters.project } });
            }}
          >
            <Plus aria-hidden /> Nuevo evento
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Anterior" onClick={() => setCursor(step(view, cursor, -1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(null)}>
            Hoy
          </Button>
          <Button variant="ghost" size="icon" aria-label="Siguiente" onClick={() => setCursor(step(view, cursor, 1))}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <h2 className="nums order-last w-full text-lg font-semibold sm:order-none sm:w-auto" aria-live="polite">
          {periodTitle(view, cursor)}
        </h2>
        <Segmented
          className="ml-auto"
          label="Vista"
          value={view}
          onChange={setView}
          options={[
            { value: "dia", label: "Día" },
            { value: "semana", label: "Semana" },
            { value: "mes", label: "Mes" },
          ]}
        />
      </div>
      <div className="mb-4 flex scrollbar-none gap-2 overflow-x-auto py-1">
        <FilterSelect<CalendarFilters["project"]>
          label="Proyecto"
          value={filters.project}
          onChange={(project) => setFilters((f) => ({ ...f, project }))}
          options={[
            { value: "all", label: "Todos los proyectos" },
            ...(Object.keys(PROJECT_LABELS) as Enums<"project">[]).map((p) => ({ value: p, label: PROJECT_LABELS[p] })),
          ]}
        />
        <FilterSelect<CalendarFilters["visibility"]>
          label="Visibilidad"
          value={filters.visibility}
          onChange={(visibility) => setFilters((f) => ({ ...f, visibility }))}
          options={[
            { value: "all", label: "Todo" },
            { value: "personal", label: VISIBILITY_LABELS.personal },
            { value: "shared", label: VISIBILITY_LABELS.shared },
          ]}
        />
      </div>

      {loading ? (
        <ListSkeleton rows={5} />
      ) : failed ? (
        <LoadError onRetry={() => window.location.reload()} />
      ) : view === "mes" ? (
        <MonthView days={days} entries={entries} cursor={cursor} today={today} onOpen={open} onCreate={create} onShowDay={showDay} />
      ) : desktop ? (
        <TimeGrid
          key={view}
          days={days}
          entries={entries}
          today={today}
          now={hours * 60 + mins}
          onOpen={open}
          onCreate={create}
          onShowDay={showDay}
        />
      ) : (
        <DayList days={days} entries={entries} today={today} onOpen={open} onCreate={(day) => create(day)} />
      )}

      <EventForm
        open={editing?.type === "event"}
        onOpenChange={close}
        event={editing?.type === "event" ? events.rows.find((e) => e.id === editing.id) : undefined}
        occurrenceStart={editing?.type === "event" ? editing.occurrenceStart : undefined}
        defaults={editing?.type === "event" ? editing.defaults : undefined}
      />
      <TaskForm
        open={editing?.type === "task"}
        onOpenChange={close}
        task={editing?.type === "task" ? tasks.rows.find((t) => t.id === editing.id) : undefined}
      />
    </>
  );
}
