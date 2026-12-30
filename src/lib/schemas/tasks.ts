import { z } from "zod";
import { Constants } from "@/lib/supabase/database.types";

const { visibility, project, task_status, priority } = Constants.public.Enums;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function isRealDate(s: string): boolean {
  const [y, m, d] = s.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

const dateField = z
  .string({ error: "Indica una fecha" })
  .regex(DATE_RE, { error: "Usa el formato AAAA-MM-DD" })
  .refine(isRealDate, { error: "La fecha no existe" });

export const taskSchema = z
  .object({
    visibility: z.enum(visibility, { error: "Elige si la tarea es personal o compartida" }),
    title: z
      .string({ error: "Escribe un título" })
      .trim()
      .min(1, { error: "Escribe un título" })
      .max(300, { error: "El título no puede superar los 300 caracteres" }),
    notes: z.string().trim().max(5000, { error: "Las notas no pueden superar los 5000 caracteres" }).nullable(),
    project: z.enum(project, { error: "Elige un proyecto" }),
    status: z.enum(task_status, { error: "Elige un estado" }),
    priority: z.enum(priority, { error: "Elige una prioridad" }),
    assignee_id: z.uuid({ error: "La persona asignada no es válida" }).nullable(),
    due_date: dateField.nullable(),
    due_time: z.string().regex(TIME_RE, { error: "Usa el formato HH:MM" }).nullable(),
    remind_days: z
      .number({ error: "Introduce un número de días" })
      .int({ error: "Los días deben ser un número entero" })
      .min(0, { error: "No puede ser negativo" })
      .max(60, { error: "Como máximo 60 días" })
      .nullable(),
    tags: z
      .array(z.string().trim().min(1, { error: "Las etiquetas no pueden estar vacías" }).max(30, { error: "Cada etiqueta, como máximo 30 caracteres" }))
      .max(20, { error: "Como máximo 20 etiquetas" })
      .default([]),
    phase: z.string().trim().min(1, { error: "La fase no puede estar vacía" }).max(40, { error: "La fase no puede superar 40 caracteres" }).nullable(),
    position: z.number({ error: "La posición debe ser un número" }).default(0),
  })
  .refine((v) => v.due_time === null || v.due_date !== null, {
    error: "Para fijar una hora, primero pon una fecha",
    path: ["due_time"],
  });

export const eventSchema = z
  .object({
    visibility: z.enum(visibility, { error: "Elige si el evento es personal o compartido" }),
    title: z
      .string({ error: "Escribe un título" })
      .trim()
      .min(1, { error: "Escribe un título" })
      .max(500, { error: "El título no puede superar los 500 caracteres" }),
    description: z.string().trim().max(5000, { error: "La descripción no puede superar los 5000 caracteres" }).nullable(),
    location: z.string().trim().max(300, { error: "El lugar no puede superar los 300 caracteres" }).nullable(),
    project: z.enum(project, { error: "Elige un proyecto" }),
    priority: z.enum(priority, { error: "Elige una prioridad" }),
    assignee_id: z.uuid({ error: "La persona asignada no es válida" }).nullable(),
    tags: z
      .array(z.string().trim().min(1, { error: "Las etiquetas no pueden estar vacías" }).max(30, { error: "Cada etiqueta, como máximo 30 caracteres" }))
      .max(20, { error: "Como máximo 20 etiquetas" })
      .default([]),
    starts_at: z.date({ error: "Indica el inicio del evento" }),
    ends_at: z.date({ error: "Indica el fin del evento" }),
    all_day: z.boolean({ error: "Indica si es de día completo" }).default(false),
    rrule: z
      .string()
      .trim()
      .max(500, { error: "La repetición no puede superar los 500 caracteres" })
      .regex(/^FREQ=[A-Z]+/, { error: "La repetición no es válida" })
      .nullable(),
    exdates: z.array(z.date({ error: "Fecha excluida no válida" })).default([]),
  })
  .refine((v) => v.ends_at.getTime() >= v.starts_at.getTime(), {
    error: "El fin no puede ser anterior al inicio",
    path: ["ends_at"],
  });

export type TaskInput = z.infer<typeof taskSchema>;
export type EventInput = z.infer<typeof eventSchema>;
