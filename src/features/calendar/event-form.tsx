"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { OptionSelect, PersonSelect, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { addTag } from "@/features/tasks/logic";
import { TagInput } from "@/features/tasks/tag-input";
import { useIsDesktop } from "@/hooks/use-media";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, diffDays, formatTime, toDateStr, zonedToUtc } from "@/lib/dates";
import { PRIORITY_LABELS, PROJECT_LABELS } from "@/lib/labels";
import { eventSchema, type EventInput } from "@/lib/schemas/tasks";
import type { Enums } from "@/lib/supabase/database.types";
import { addMinutes, shiftEnd, type Moment } from "./layout";
import { buildRrule, parseRepeat, REPEAT_LABELS, type Repeat } from "./recurrence";

export interface EventFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: Row<"events">;
  /** Inicio de la ocurrencia pulsada en una serie. */
  occurrenceStart?: Date;
  defaults?: Partial<EventInput>;
}

export function EventForm(props: EventFormProps) {
  return props.open ? (
    <EventFormBody key={`${props.event?.id ?? "new"}:${props.occurrenceStart?.getTime() ?? ""}`} {...props} />
  ) : null;
}

const moment = (d: Date): Moment => ({ date: toDateStr(d), time: formatTime(d) });

function initialRange({ event, occurrenceStart, defaults }: EventFormProps) {
  let start: Date;
  let end: Date;
  let allDay = defaults?.all_day ?? false;
  if (event) {
    const masterStart = new Date(event.starts_at);
    const masterEnd = new Date(event.ends_at);
    allDay = event.all_day;
    start = (event.rrule && occurrenceStart) || masterStart;
    end = allDay
      ? zonedToUtc(addDaysStr(toDateStr(start), diffDays(toDateStr(masterStart), toDateStr(masterEnd))))
      : new Date(start.getTime() + masterEnd.getTime() - masterStart.getTime());
  } else {
    const nextHour = new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000);
    start = defaults?.starts_at ?? nextHour;
    end = defaults?.ends_at ?? (allDay ? zonedToUtc(addDaysStr(toDateStr(start), 1)) : new Date(start.getTime() + 3_600_000));
  }
  // En día completo el fin guardado es exclusivo; el formulario enseña el último día.
  const last = allDay ? new Date(Math.max(start.getTime(), end.getTime() - 1)) : end;
  return {
    allDay,
    start: allDay ? { date: toDateStr(start), time: "09:00" } : moment(start),
    end: allDay ? { date: toDateStr(last), time: "10:00" } : moment(last),
  };
}

function EventFormBody(props: EventFormProps) {
  const { open, onOpenChange, event, occurrenceStart, defaults } = props;
  const { userId } = useSession();
  const { create, update, remove } = useTable("events");
  const desktop = useIsDesktop();
  const initial = { ...defaults, ...event };

  const [range, setRange] = useState(() => initialRange(props));
  const [title, setTitle] = useState(initial.title ?? "");
  const [location, setLocation] = useState(initial.location ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [project, setProject] = useState<Enums<"project">>(initial.project ?? "general");
  const [priority, setPriority] = useState<Enums<"priority">>(initial.priority ?? "medium");
  const [tags, setTags] = useState<string[]>(initial.tags ?? []);
  const [tagText, setTagText] = useState("");
  const [rule] = useState(() => parseRepeat(event?.rrule ?? defaults?.rrule ?? null));
  const [repeat, setRepeat] = useState<Repeat>(rule.repeat);
  const [until, setUntil] = useState(rule.until);
  const [chosenVisibility, setVisibility] = useState(initial.visibility);
  const [chosenAssignee, setAssignee] = useState(initial.assignee_id);
  const [errors, setErrors] = useState<Partial<Record<keyof EventInput | "until", string[]>>>({});
  const [deleting, setDeleting] = useState(false);

  const visibility = chosenVisibility ?? (project === "general" ? "personal" : "shared");
  const assignee = chosenAssignee !== undefined ? chosenAssignee : visibility === "personal" ? userId : null;
  const mine = !event || event.created_by === userId;
  const series = Boolean(event?.rrule);
  const { allDay, start, end } = range;

  const setStart = (patch: Partial<Moment>) =>
    setRange((r) => {
      const next = { ...r.start, ...patch };
      return { ...r, start: next, end: shiftEnd(r.start, next, r.end) };
    });
  const setEnd = (patch: Partial<Moment>) => setRange((r) => ({ ...r, end: { ...r.end, ...patch } }));

  const close = (message: string) => {
    onOpenChange(false);
    toast.success(message);
  };

  const submit = () => {
    if (!start.date || !end.date || (!allDay && (!start.time || !end.time))) {
      return setErrors({ starts_at: ["Completa las fechas y las horas"] });
    }
    if (allDay && end.date < start.date) return setErrors({ ends_at: ["El fin no puede ser anterior al inicio"] });
    const startsAt = zonedToUtc(start.date, allDay ? "00:00" : start.time);
    const endsAt = allDay ? zonedToUtc(addDaysStr(end.date, 1)) : zonedToUtc(end.date, end.time);
    const repeats = repeat !== "none" && repeat !== "custom";
    if (repeats && until && until < start.date) return setErrors({ until: ["Debe ser posterior al inicio"] });
    const unchanged = repeat === rule.repeat && until === rule.until && allDay === (event?.all_day ?? allDay);
    const rrule =
      event?.rrule && unchanged
        ? event.rrule
        : repeat === "custom"
          ? (event?.rrule ?? defaults?.rrule ?? null)
          : buildRrule(repeat, until, allDay);
    const result = eventSchema.safeParse({
      visibility,
      title,
      description: description.trim() || null,
      location: location.trim() || null,
      project,
      priority,
      assignee_id: assignee,
      tags: addTag(tags, tagText),
      starts_at: startsAt,
      ends_at: endsAt,
      all_day: allDay,
      // La regla ya es válida o es la importada, que se conserva tal cual.
      rrule: null,
    });
    if (!result.success) return setErrors(z.flattenError(result.error).fieldErrors);
    const data = { ...result.data, rrule, exdates: undefined };
    let from = startsAt;
    let to = endsAt;
    let exdates = event?.exdates ?? [];
    if (rrule && event?.rrule && occurrenceStart) {
      // Se edita una ocurrencia: el mismo desplazamiento se aplica al inicio de la serie.
      const shift = diffDays(toDateStr(occurrenceStart), start.date);
      const movedDay = (d: Date) => zonedToUtc(addDaysStr(toDateStr(d), shift), allDay ? "00:00" : start.time);
      from = movedDay(new Date(event.starts_at));
      to = allDay
        ? zonedToUtc(addDaysStr(toDateStr(from), diffDays(start.date, end.date) + 1))
        : new Date(from.getTime() + endsAt.getTime() - startsAt.getTime());
      exdates = exdates.map((d) => movedDay(new Date(d)).toISOString());
    }
    const row = { ...data, starts_at: from.toISOString(), ends_at: to.toISOString(), exdates: rrule ? exdates : [] };
    if (event) update(event.id, row);
    else create(row);
    close(event ? "Evento guardado" : "Evento creado");
  };

  const removeSeries = () => {
    if (!event) return;
    remove(event.id);
    close(series ? "Serie eliminada" : "Evento eliminado");
  };
  const removeOne = () => {
    if (!event) return;
    const skipped = (occurrenceStart ?? new Date(event.starts_at)).toISOString();
    update(event.id, { exdates: [...event.exdates, skipped] });
    close("Día eliminado de la serie");
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={event ? "Editar evento" : "Nuevo evento"}
      description={series ? "Los cambios se aplican a toda la serie." : undefined}
      submitLabel={event ? "Guardar evento" : "Crear evento"}
      onSubmit={submit}
      onDelete={event && !series ? removeSeries : undefined}
      deleteTarget="este evento"
    >
      <Field label="Título" error={errors.title?.[0]}>
        {(a) => <Input {...a} value={title} autoFocus={desktop} autoComplete="off" onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
        Todo el día
        <Switch checked={allDay} onCheckedChange={(v) => setRange((r) => ({ ...r, allDay: v }))} />
      </label>
      {(["start", "end"] as const).map((side) => {
        const value = side === "start" ? start : end;
        const set = side === "start" ? setStart : setEnd;
        const label = side === "start" ? "Empieza" : allDay ? "Último día" : "Termina";
        const error = side === "start" ? errors.starts_at?.[0] : errors.ends_at?.[0];
        return (
          <div key={side} className={allDay ? undefined : "grid grid-cols-[3fr_2fr] gap-3"}>
            <Field label={label} error={error}>
              {(a) => <Input {...a} type="date" className="nums" value={value.date} onChange={(e) => set({ date: e.target.value })} />}
            </Field>
            {allDay ? null : (
              <Field label="Hora">
                {(a) => (
                  <Input
                    {...a}
                    type="time"
                    aria-label={`Hora de ${side === "start" ? "inicio" : "fin"}`}
                    className="nums"
                    value={value.time}
                    onChange={(e) => set({ time: e.target.value })}
                  />
                )}
              </Field>
            )}
          </div>
        );
      })}
      {!allDay && start.date && start.time && !event && end.date + end.time < start.date + start.time ? (
        <Button type="button" variant="outline" size="sm" onClick={() => setRange((r) => ({ ...r, end: addMinutes(r.start, 60) }))}>
          Ajustar el fin a una hora después
        </Button>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Repetición">
          {(a) => (
            <OptionSelect<Repeat>
              {...a}
              value={repeat}
              onChange={setRepeat}
              options={(rule.repeat === "custom" ? { ...REPEAT_LABELS, custom: "Personalizada" } : REPEAT_LABELS) as Record<Repeat, string>}
            />
          )}
        </Field>
        {repeat !== "none" && repeat !== "custom" ? (
          <Field label="Hasta (opcional)" error={errors.until?.[0]}>
            {(a) => <Input {...a} type="date" className="nums" value={until} onChange={(e) => setUntil(e.target.value)} />}
          </Field>
        ) : null}
      </div>
      <Field label="Lugar" error={errors.location?.[0]}>
        {(a) => <Input {...a} value={location} onChange={(e) => setLocation(e.target.value)} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Proyecto" error={errors.project?.[0]}>
          {(a) => <OptionSelect {...a} value={project} options={PROJECT_LABELS} onChange={setProject} />}
        </Field>
        <Field label="Prioridad" error={errors.priority?.[0]}>
          {(a) => <OptionSelect {...a} value={priority} options={PRIORITY_LABELS} onChange={setPriority} />}
        </Field>
      </div>
      <Field label="Para" error={errors.assignee_id?.[0]}>
        {(a) => (
          <PersonSelect
            {...a}
            value={assignee}
            onChange={(v) => {
              setAssignee(v);
              if (v !== userId && mine) setVisibility("shared");
            }}
          />
        )}
      </Field>
      <VisibilityToggle
        value={visibility}
        ownerId={event?.created_by}
        onChange={(v) => {
          setVisibility(v);
          if (v === "personal") setAssignee(userId);
        }}
      />
      <Field label="Etiquetas" error={errors.tags?.[0]}>
        {(a) => <TagInput {...a} tags={tags} onTagsChange={setTags} text={tagText} onTextChange={setTagText} />}
      </Field>
      <Field label="Descripción" error={errors.description?.[0]}>
        {(a) => <Textarea {...a} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </Field>
      {series ? (
        <>
          <Button type="button" variant="ghost" className="text-destructive" onClick={() => setDeleting(true)}>
            <Trash2 aria-hidden /> Eliminar
          </Button>
          <AlertDialog open={deleting} onOpenChange={setDeleting}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar este evento repetido?</AlertDialogTitle>
                <AlertDialogDescription>Puedes quitar solo el día elegido o todas las repeticiones.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction className={buttonVariants({ variant: "outline" })} onClick={removeOne}>
                  Solo este día
                </AlertDialogAction>
                <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={removeSeries}>
                  Toda la serie
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </FormDrawer>
  );
}
