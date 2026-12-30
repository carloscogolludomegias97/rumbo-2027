/** Campos que viajan entre Rumbo y un calendario externo. */
export interface EventData {
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  rrule: string | null;
  exdates: string[];
}

export interface RemoteEvent {
  externalId: string;
  etag: string | null;
  /** Última modificación fuera, si el proveedor la da. */
  updatedAt: Date | null;
  /** null = borrado fuera. */
  data: EventData | null;
  /** Ocurrencia suelta de una serie: su fecha original se excluye del maestro. */
  exceptionOf?: { externalId: string; originalStart: string };
}

export interface KnownLink {
  externalId: string;
  etag: string | null;
}

export interface PullResult {
  events: RemoteEvent[];
  nextToken: string | null;
}

export interface CalendarProvider {
  pull(token: string | null, links: KnownLink[]): Promise<PullResult>;
  create(eventId: string, data: EventData): Promise<KnownLink>;
  update(link: KnownLink, data: EventData, links: KnownLink[]): Promise<KnownLink>;
  remove(link: KnownLink): Promise<void>;
  listCalendars(): Promise<{ id: string; name: string }[]>;
}

/** La persona tiene que volver a conectar la cuenta. */
export class ReauthError extends Error {}
/** El elemento cambió fuera entre la lectura y la escritura: se resuelve en la próxima pasada. */
export class StaleError extends Error {}
/** El proveedor no permite modificar ese evento (p. ej. una invitación ajena). */
export class ReadOnlyError extends Error {}

export const PULL_PAST_DAYS = 90;
