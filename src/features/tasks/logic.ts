import { addDaysStr, type DateStr } from "@/lib/dates";
import type { Row } from "@/lib/data/tables";
import type { Enums } from "@/lib/supabase/database.types";

export type Task = Row<"tasks">;

export const GROUPS = [
  { id: "overdue", label: "Atrasadas" },
  { id: "today", label: "Hoy" },
  { id: "week", label: "Próximos 7 días" },
  { id: "later", label: "Más adelante" },
  { id: "undated", label: "Sin fecha" },
  { id: "done", label: "Hechas" },
] as const;

export type GroupId = (typeof GROUPS)[number]["id"];

const RANK: Record<Enums<"priority">, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

function byDue(a: Task, b: Task) {
  return (
    (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
    (a.due_time ?? "99").localeCompare(b.due_time ?? "99") ||
    RANK[a.priority] - RANK[b.priority] ||
    a.created_at.localeCompare(b.created_at)
  );
}

export function groupOf(task: Task, today: DateStr): GroupId {
  if (task.status === "done") return "done";
  if (!task.due_date) return "undated";
  if (task.due_date < today) return "overdue";
  if (task.due_date === today) return "today";
  return task.due_date <= addDaysStr(today, 7) ? "week" : "later";
}

export function groupTasks(tasks: Task[], today: DateStr): Record<GroupId, Task[]> {
  const out: Record<GroupId, Task[]> = { overdue: [], today: [], week: [], later: [], undated: [], done: [] };
  for (const task of tasks) out[groupOf(task, today)].push(task);
  for (const { id } of GROUPS) out[id].sort(byDue);
  out.done.sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  return out;
}

export interface TaskFilters {
  project: Enums<"project"> | "all";
  /** "all" o el id de una persona; las tareas de ambos cuentan para los dos. */
  person: string;
  search: string;
  tag: string;
}

export const NO_FILTERS: TaskFilters = { project: "all", person: "all", search: "", tag: "all" };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");

export function filterTasks(tasks: Task[], f: TaskFilters): Task[] {
  const needle = fold(f.search.trim());
  return tasks.filter(
    (t) =>
      (f.project === "all" || t.project === f.project) &&
      (f.person === "all" || t.assignee_id === null || t.assignee_id === f.person) &&
      (f.tag === "all" || t.tags.includes(f.tag)) &&
      (!needle || fold(`${t.title} ${t.notes ?? ""} ${t.tags.join(" ")}`).includes(needle)),
  );
}

export function columnOf(tasks: Task[], status: Enums<"task_status">): Task[] {
  return tasks
    .filter((t) => t.status === status)
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

export interface MovePlan {
  position: number;
  /** Otras tareas a recolocar cuando los vecinos no dejan hueco entre sí. */
  renumber: { id: string; position: number }[];
}

/**
 * Posición para dejar `movedId` delante de `beforeId` (null = al final) en una
 * columna ya ordenada: la media de sus vecinos.
 */
export function planMove(column: Pick<Task, "id" | "position">[], movedId: string, beforeId: string | null): MovePlan {
  const rest = column.filter((t) => t.id !== movedId);
  const found = beforeId === null ? -1 : rest.findIndex((t) => t.id === beforeId);
  const index = found === -1 ? rest.length : found;
  const prev = rest[index - 1]?.position;
  const next = rest[index]?.position;
  if (prev === undefined) return { position: next === undefined ? 0 : next - 1, renumber: [] };
  if (next === undefined) return { position: prev + 1, renumber: [] };
  const middle = (prev + next) / 2;
  if (middle > prev && middle < next) return { position: middle, renumber: [] };
  const renumber = rest
    .map((t, i) => ({ id: t.id, position: i < index ? i : i + 1, old: t.position }))
    .filter((t) => t.position !== t.old)
    .map(({ id, position }) => ({ id, position }));
  return { position: index, renumber };
}

export function addTag(tags: string[], raw: string): string[] {
  const next = [...tags];
  for (const piece of raw.split(",")) {
    const tag = piece.trim().replace(/^#/, "").slice(0, 30);
    if (tag && next.length < 20 && !next.some((t) => fold(t) === fold(tag))) next.push(tag);
  }
  return next;
}

const WEEKDAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

/** Entrada rápida: «Llamar al banco mañana #hipoteca». La fecha solo se lee al final. */
export function parseQuickAdd(input: string, today: DateStr): { title: string; due_date: DateStr | null; tags: string[] } {
  let tags: string[] = [];
  let title = input
    .replace(/(^|\s)#([^\s#,]+)/g, (_, space: string, tag: string) => {
      tags = addTag(tags, tag);
      return space;
    })
    .replace(/\s+/g, " ")
    .trim();
  let due_date: DateStr | null = null;
  const match = /\s(hoy|pasado mañana|mañana|el (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo))$/i.exec(title);
  // «por la mañana» habla de la hora, no del día.
  if (match && !/\b(la|de|por)$/i.test(title.slice(0, match.index))) {
    const word = fold(match[1]);
    if (word === "hoy") due_date = today;
    else if (word === "manana") due_date = addDaysStr(today, 1);
    else if (word === "pasado manana") due_date = addDaysStr(today, 2);
    else {
      const weekday = WEEKDAYS.indexOf(word.slice(3));
      const current = new Date(`${today}T12:00:00Z`).getUTCDay();
      due_date = addDaysStr(today, (weekday - current + 7) % 7 || 7);
    }
    title = title.slice(0, match.index).trim();
  }
  return { title: title.slice(0, 300), due_date, tags };
}
