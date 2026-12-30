import { PRIORITY_LABELS, SNAG_STATUS_LABELS, type SnagStatus } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";

export type Snag = Tables<"snags">;

export const snagStatus = (s: Snag) => s.status as SnagStatus;

const RANK = { urgent: 0, high: 1, medium: 2, low: 3 } as const;

export function sortSnags(snags: Snag[]) {
  return [...snags].sort(
    (a, b) => a.room.localeCompare(b.room, "es") || RANK[a.severity] - RANK[b.severity] || a.created_at.localeCompare(b.created_at),
  );
}

/** Texto plano para enviar a la promotora: solo lo que sigue sin resolver. */
export function promoterReport(projectName: string, snags: Snag[], date: string) {
  const pending = sortSnags(snags).filter((s) => s.status !== "fixed");
  const rooms = [...new Set(pending.map((s) => s.room))];
  const blocks = rooms.map((room) =>
    [
      `${room}:`,
      ...pending
        .filter((s) => s.room === room)
        .map((s, i) => `${i + 1}. ${s.description} (gravedad ${PRIORITY_LABELS[s.severity].toLowerCase()}, ${SNAG_STATUS_LABELS[snagStatus(s)].toLowerCase()})`),
    ].join("\n"),
  );
  return [`Defectos pendientes de ${projectName} a ${date}`, ...blocks].join("\n\n");
}
