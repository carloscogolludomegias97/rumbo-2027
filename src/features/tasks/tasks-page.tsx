"use client";

import { Columns3, List, ListTodo, Plus, Search, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { Segmented } from "@/components/shared/controls";
import { EmptyState, ListSkeleton, LoadError, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { todayStr } from "@/lib/dates";
import { PROJECT_LABELS } from "@/lib/labels";
import type { Enums } from "@/lib/supabase/database.types";
import { FilterSelect } from "./filter-select";
import { filterTasks, NO_FILTERS, type Task, type TaskFilters } from "./logic";
import { QuickAdd } from "./quick-add";
import { TaskBoard } from "./task-board";
import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";
import { useStored } from "./use-stored";

const VIEWS = ["lista", "tablero"] as const;

export function TasksPage() {
  const { userId, partner } = useSession();
  const { rows, isLoading, error } = useTable("tasks");
  const [stored, setView] = useStored("rumbo:vista-tareas", VIEWS);
  const view = stored ?? "lista";
  const [filters, setFilters] = useState<TaskFilters>(NO_FILTERS);
  const [form, setForm] = useState<{ open: boolean; id?: string }>({ open: false });
  const today = useMemo(() => todayStr(), []);

  const filtered = useMemo(() => filterTasks(rows, filters), [rows, filters]);
  const tags = useMemo(() => [...new Set(rows.flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b, "es")), [rows]);
  const set = (patch: Partial<TaskFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const open = (task: Task) => setForm({ open: true, id: task.id });
  const add = () => setForm({ open: true });

  return (
    <>
      <PageHeader
        title="Tareas"
        actions={
          <Button onClick={add}>
            <Plus aria-hidden /> Nueva tarea
          </Button>
        }
      />
      <QuickAdd filters={filters} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="-mx-4 flex w-[calc(100%+2rem)] scrollbar-none items-center gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:w-auto md:flex-1 md:px-0">
          <FilterSelect<TaskFilters["project"]>
            label="Proyecto"
            value={filters.project}
            onChange={(project) => set({ project })}
            options={[
              { value: "all", label: "Todos" },
              ...(Object.keys(PROJECT_LABELS) as Enums<"project">[]).map((p) => ({ value: p, label: PROJECT_LABELS[p] })),
            ]}
          />
          {partner ? (
            <FilterSelect
              label="Persona"
              value={filters.person}
              onChange={(person) => set({ person })}
              options={[
                { value: "all", label: "Todas" },
                { value: userId, label: "Mías" },
                { value: partner.id, label: partner.name },
              ]}
            />
          ) : null}
          {tags.length > 0 ? (
            <FilterSelect
              label="Etiqueta"
              value={filters.tag}
              onChange={(tag) => set({ tag })}
              options={[{ value: "all", label: "Etiquetas" }, ...tags.map((t) => ({ value: t, label: t }))]}
            />
          ) : null}
          <div className="relative min-w-28 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              aria-label="Buscar tareas"
              placeholder="Buscar"
              value={filters.search}
              onChange={(e) => set({ search: e.target.value })}
              className="pl-9"
            />
          </div>
        </div>
        <Segmented
          label="Vista"
          value={view}
          onChange={setView}
          options={[
            { value: "lista", label: "Lista", icon: List },
            { value: "tablero", label: "Tablero", icon: Columns3 },
          ]}
        />
      </div>

      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : error ? (
        <LoadError onRetry={() => window.location.reload()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="Todavía no hay tareas"
          description="Apunta lo primero que tengáis pendiente para 2027: el banco, la reserva del salón, la compra de la semana."
          action={<Button onClick={add}>Crear la primera tarea</Button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Ninguna tarea coincide"
          action={
            <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>
              Quitar filtros
            </Button>
          }
        />
      ) : view === "lista" ? (
        <TaskList tasks={filtered} today={today} onOpen={open} />
      ) : (
        <TaskBoard tasks={filtered} allTasks={rows} onOpen={open} />
      )}

      <TaskForm
        open={form.open}
        onOpenChange={(o) => setForm((f) => ({ ...f, open: o }))}
        task={rows.find((t) => t.id === form.id)}
        defaults={filters.project === "all" ? undefined : { project: filters.project }}
      />
    </>
  );
}
