import type { Enums } from "@/lib/supabase/database.types";

/**
 * Hitos y tareas de una boda civil o religiosa en España. Orientativo: los
 * trámites del expediente matrimonial dependen del Registro Civil, del notario
 * o de la parroquia.
 *
 * `monthsBefore` se cuenta respecto a la fecha de la boda (`weddings.date`).
 */

export const WEDDING_MILESTONES = [
  { id: "18m", label: "18 meses antes", monthsBefore: 18 },
  { id: "12m", label: "12 meses antes", monthsBefore: 12 },
  { id: "9m", label: "9 meses antes", monthsBefore: 9 },
  { id: "6m", label: "6 meses antes", monthsBefore: 6 },
  { id: "3m", label: "3 meses antes", monthsBefore: 3 },
  { id: "1m", label: "1 mes antes", monthsBefore: 1 },
  { id: "week", label: "Una semana antes", monthsBefore: 0.25 },
] as const;

export type WeddingMilestoneId = (typeof WEDDING_MILESTONES)[number]["id"];

export interface WeddingTaskTemplate {
  phase: WeddingMilestoneId;
  title: string;
  notes?: string;
  priority: Enums<"priority">;
}

export const WEDDING_TASKS: WeddingTaskTemplate[] = [
  // 18 meses
  {
    phase: "18m",
    title: "Fijar la fecha y el presupuesto máximo",
    notes: "Confirmad el día y el tope de gasto los dos antes de mirar proveedores.",
    priority: "high",
  },
  {
    phase: "18m",
    title: "Visitar fincas y espacios para el banquete",
    notes: "Pregunta por la fecha libre, el aforo, la exclusividad y la cláusula en caso de lluvia.",
    priority: "high",
  },
  {
    phase: "18m",
    title: "Reservar la finca y pagar la señal",
    notes: "Revisa las condiciones de cancelación antes de firmar.",
    priority: "urgent",
  },
  {
    phase: "18m",
    title: "Hacer una primera lista de invitados",
    priority: "medium",
  },
  {
    phase: "18m",
    title: "Valorar unas capitulaciones matrimoniales",
    notes: "Si queréis un régimen distinto al de gananciales, se firman ante notario.",
    priority: "low",
  },

  // 12 meses
  {
    phase: "12m",
    title: "Iniciar el expediente matrimonial",
    notes: "Se tramita en el Registro Civil o ante notario. Reúne antes los certificados de nacimiento y de estado civil.",
    priority: "urgent",
  },
  {
    phase: "12m",
    title: "Elegir el tipo de ceremonia: civil, religiosa o laica",
    notes: "La ceremonia religiosa requiere su propio expediente con la parroquia.",
    priority: "high",
  },
  {
    phase: "12m",
    title: "Contratar fotografía y vídeo",
    priority: "high",
  },
  {
    phase: "12m",
    title: "Contratar la música o el DJ y comprobar disponibilidad",
    priority: "medium",
  },
  {
    phase: "12m",
    title: "Reunir certificados de nacimiento y de estado civil",
    notes: "Pide copias literales recientes; algunos trámites exigen una antigüedad máxima.",
    priority: "medium",
  },

  // 9 meses
  {
    phase: "9m",
    title: "Reservar el catering y el menú de degustación",
    priority: "high",
  },
  {
    phase: "9m",
    title: "Elegir el vestuario y pedir medidas",
    notes: "Los vestidos a medida pueden tardar entre 6 y 9 meses.",
    priority: "medium",
  },
  {
    phase: "9m",
    title: "Contratar un seguro de cancelación del evento",
    notes: "Revisa si cubre la anulación por causas de fuerza mayor.",
    priority: "medium",
  },
  {
    phase: "9m",
    title: "Enviar los save the date",
    priority: "low",
  },

  // 6 meses
  {
    phase: "6m",
    title: "Enviar las invitaciones con fecha límite de confirmación",
    priority: "high",
  },
  {
    phase: "6m",
    title: "Reservar un bloque de habitaciones para los invitados",
    priority: "medium",
  },
  {
    phase: "6m",
    title: "Probar el menú y pedir presupuesto de flores y decoración",
    priority: "medium",
  },
  {
    phase: "6m",
    title: "Confirmar el calendario de pagos con cada proveedor",
    notes: "Anota cada plazo, su importe y si hay que pagar en efectivo o por transferencia.",
    priority: "high",
  },

  // 3 meses
  {
    phase: "3m",
    title: "Cerrar la lista de mesas y el seating plan",
    priority: "high",
  },
  {
    phase: "3m",
    title: "Confirmar horarios con la finca, el catering y los músicos",
    priority: "high",
  },
  {
    phase: "3m",
    title: "Encargar las alianzas y revisar el grabado",
    priority: "medium",
  },
  {
    phase: "3m",
    title: "Preparar las lecturas y el guion de la ceremonia",
    priority: "low",
  },

  // 1 mes
  {
    phase: "1m",
    title: "Confirmar el número final de invitados con la finca",
    notes: "Los proveedores cobran por cubierto. Ajusta la cifra a tiempo.",
    priority: "urgent",
  },
  {
    phase: "1m",
    title: "Pagar los saldos pendientes y guardar las facturas",
    priority: "high",
  },
  {
    phase: "1m",
    title: "Hacer la última prueba de vestuario y peluquería",
    priority: "medium",
  },
  {
    phase: "1m",
    title: "Preparar un plan B por si llueve",
    priority: "high",
  },
  {
    phase: "1m",
    title: "Organizar el ensayo de la ceremonia",
    priority: "low",
  },

  // Una semana
  {
    phase: "week",
    title: "Confirmar horarios con todos los proveedores",
    priority: "high",
  },
  {
    phase: "week",
    title: "Entregar a los proveedores el timing del día y la lista de mesas",
    priority: "high",
  },
  {
    phase: "week",
    title: "Preparar el sobre con los pagos finales y las facturas",
    priority: "medium",
  },
  {
    phase: "week",
    title: "Preparar la maleta para la primera noche de casados",
    priority: "low",
  },
];

export const WEDDING_CATEGORIES = [
  { id: "finca-catering", label: "Finca y catering", share: 45 },
  { id: "foto-video", label: "Foto y vídeo", share: 10 },
  { id: "musica", label: "Música", share: 6 },
  { id: "vestuario", label: "Vestuario", share: 10 },
  { id: "flores", label: "Flores y decoración", share: 6 },
  { id: "invitaciones", label: "Invitaciones", share: 2 },
  { id: "alianzas", label: "Alianzas", share: 3 },
  { id: "transporte", label: "Transporte", share: 2 },
  { id: "viaje", label: "Viaje de novios", share: 13 },
  { id: "otros", label: "Otros", share: 3 },
] as const;

export type WeddingCategoryId = (typeof WEDDING_CATEGORIES)[number]["id"];
