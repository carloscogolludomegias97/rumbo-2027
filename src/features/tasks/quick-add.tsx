"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/data/session";
import { formatDate, todayStr } from "@/lib/dates";
import { parseQuickAdd, type TaskFilters } from "./logic";
import { useTaskActions } from "./use-task-actions";

/** Intro crea la tarea; hereda el proyecto, la persona y la etiqueta que se están filtrando. */
export function QuickAdd({ filters }: { filters: TaskFilters }) {
  const { userId } = useSession();
  const { create } = useTaskActions();
  const [text, setText] = useState("");

  const submit = () => {
    const { title, due_date, tags } = parseQuickAdd(text, todayStr());
    if (!title) return;
    const project = filters.project === "all" ? "general" : filters.project;
    const forOther = filters.person !== "all" && filters.person !== userId;
    const visibility = project === "general" && !forOther ? "personal" : "shared";
    if (filters.tag !== "all" && !tags.includes(filters.tag)) tags.push(filters.tag);
    create({
      title,
      due_date,
      tags,
      project,
      visibility,
      assignee_id: forOther ? filters.person : visibility === "personal" || filters.person === userId ? userId : null,
    });
    setText("");
    toast.success("Tarea creada", { description: due_date ? `Para el ${formatDate(due_date, "short")}` : undefined });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="relative mb-3"
    >
      <Plus className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" aria-hidden />
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Añadir tarea rápida"
        aria-describedby="ayuda-tarea-rapida"
        placeholder="Añadir tarea y pulsar Intro"
        enterKeyHint="done"
        autoComplete="off"
        maxLength={300}
        className="h-11 pl-9"
      />
      <p id="ayuda-tarea-rapida" className="mt-1.5 text-xs text-muted-foreground">
        Termina con «hoy», «mañana» o «el viernes» para ponerle fecha; usa # para etiquetas.
      </p>
    </form>
  );
}
