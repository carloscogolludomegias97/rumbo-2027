"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { OptionSelect, PersonSelect, Segmented, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIsDesktop } from "@/hooks/use-media";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { PRIORITY_LABELS, PROJECT_LABELS, STATUS_LABELS } from "@/lib/labels";
import { taskSchema, type TaskInput } from "@/lib/schemas/tasks";
import type { Enums } from "@/lib/supabase/database.types";
import { HOUSE_PHASES } from "@/lib/templates/house-tasks";
import { WEDDING_MILESTONES } from "@/lib/templates/wedding-tasks";
import { addTag } from "./logic";
import { TagInput } from "./tag-input";
import { useTaskActions } from "./use-task-actions";

export interface TaskFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Row<"tasks">;
  defaults?: Partial<TaskInput>;
}

export function TaskForm(props: TaskFormProps) {
  return props.open ? <TaskFormBody key={props.task?.id ?? "new"} {...props} /> : null;
}

const REMIND: Record<string, string> = {
  none: "Sin aviso",
  "0": "El mismo día",
  "1": "1 día antes",
  "3": "3 días antes",
  "7": "7 días antes",
  "14": "14 días antes",
};

const phasesFor = (project: Enums<"project">) =>
  project === "casa" ? HOUSE_PHASES : project === "boda" ? WEDDING_MILESTONES : null;

function TaskFormBody({ open, onOpenChange, task, defaults }: TaskFormProps) {
  const { userId } = useSession();
  const { create, update, remove } = useTaskActions();
  const desktop = useIsDesktop();
  const initial = { ...defaults, ...task };

  const [title, setTitle] = useState(initial.title ?? "");
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [project, setProject] = useState<Enums<"project">>(initial.project ?? "general");
  const [date, setDate] = useState(initial.due_date ?? "");
  const [time, setTime] = useState(initial.due_time?.slice(0, 5) ?? "");
  const [priority, setPriority] = useState<Enums<"priority">>(initial.priority ?? "medium");
  const [status, setStatus] = useState<Enums<"task_status">>(initial.status ?? "todo");
  const [remind, setRemind] = useState(initial.remind_days == null ? "none" : String(initial.remind_days));
  const [tags, setTags] = useState<string[]>(initial.tags ?? []);
  const [tagText, setTagText] = useState("");
  const [phase, setPhase] = useState(initial.phase ?? "none");
  // undefined = sin tocar: sigue al proyecto y a la visibilidad.
  const [chosenVisibility, setVisibility] = useState(initial.visibility);
  const [chosenAssignee, setAssignee] = useState(initial.assignee_id);
  const [errors, setErrors] = useState<Partial<Record<keyof TaskInput, string[]>>>({});

  const visibility = chosenVisibility ?? (project === "general" ? "personal" : "shared");
  const assignee = chosenAssignee !== undefined ? chosenAssignee : visibility === "personal" ? userId : null;
  const mine = !task || task.created_by === userId;
  const phases = phasesFor(project);

  const submit = () => {
    const result = taskSchema.safeParse({
      visibility,
      title,
      notes: notes.trim() || null,
      project,
      status,
      priority,
      assignee_id: assignee,
      due_date: date || null,
      due_time: time || null,
      remind_days: remind === "none" || !date ? null : Number(remind),
      tags: addTag(tags, tagText),
      phase: phases && phase !== "none" ? phase : null,
      position: task?.position ?? defaults?.position ?? 0,
    });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    const completed_at = result.data.status === "done" ? (task?.completed_at ?? new Date().toISOString()) : null;
    if (task) update(task.id, { ...result.data, completed_at });
    else create({ ...result.data, completed_at });
    onOpenChange(false);
    toast.success(task ? "Tarea guardada" : "Tarea creada");
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={task ? "Editar tarea" : "Nueva tarea"}
      submitLabel={task ? "Guardar tarea" : "Crear tarea"}
      onSubmit={submit}
      deleteTarget="esta tarea"
      onDelete={
        task
          ? () => {
              remove(task.id);
              onOpenChange(false);
              toast.success("Tarea eliminada");
            }
          : undefined
      }
    >
      <Field label="Título" error={errors.title?.[0]}>
        {(a) => <Input {...a} value={title} autoFocus={desktop} autoComplete="off" onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      {task ? (
        <Segmented
          label="Estado"
          value={status}
          onChange={setStatus}
          options={(Object.keys(STATUS_LABELS) as Enums<"task_status">[]).map((v) => ({ value: v, label: STATUS_LABELS[v] }))}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Proyecto" error={errors.project?.[0]}>
          {(a) => (
            <OptionSelect
              {...a}
              value={project}
              options={PROJECT_LABELS}
              onChange={(v) => {
                setProject(v);
                setPhase("none");
              }}
            />
          )}
        </Field>
        <Field label="Prioridad" error={errors.priority?.[0]}>
          {(a) => <OptionSelect {...a} value={priority} options={PRIORITY_LABELS} onChange={setPriority} />}
        </Field>
      </div>
      {phases ? (
        <Field label={project === "casa" ? "Fase de la compra" : "Hito de la boda"} error={errors.phase?.[0]}>
          {(a) => (
            <OptionSelect
              {...a}
              value={phase}
              onChange={setPhase}
              options={Object.fromEntries([["none", "Ninguna"], ...phases.map((p) => [p.id, p.label])])}
            />
          )}
        </Field>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha límite" error={errors.due_date?.[0]}>
          {(a) => <Input {...a} type="date" className="nums" value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Hora" error={errors.due_time?.[0]}>
          {(a) => <Input {...a} type="time" className="nums" value={time} onChange={(e) => setTime(e.target.value)} />}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Asignada a" error={errors.assignee_id?.[0]}>
          {(a) => (
            <PersonSelect
              {...a}
              value={assignee}
              onChange={(v) => {
                setAssignee(v);
                // Si es de la otra persona, tiene que poder verla.
                if (v !== userId && mine) setVisibility("shared");
              }}
            />
          )}
        </Field>
        <Field label="Aviso" error={errors.remind_days?.[0]} hint={!date && remind !== "none" ? "Necesita una fecha" : undefined}>
          {(a) => (
            <OptionSelect
              {...a}
              value={remind}
              onChange={setRemind}
              options={remind in REMIND ? REMIND : { ...REMIND, [remind]: `${remind} días antes` }}
            />
          )}
        </Field>
      </div>
      <VisibilityToggle
        value={visibility}
        ownerId={task?.created_by}
        onChange={(v) => {
          setVisibility(v);
          if (v === "personal") setAssignee(userId);
        }}
      />
      <Field label="Etiquetas" error={errors.tags?.[0]}>
        {(a) => <TagInput {...a} tags={tags} onTagsChange={setTags} text={tagText} onTextChange={setTagText} />}
      </Field>
      <Field label="Notas" error={errors.notes?.[0]}>
        {(a) => <Textarea {...a} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
    </FormDrawer>
  );
}
