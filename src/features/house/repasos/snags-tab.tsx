"use client";

import { AlertTriangle, ClipboardCopy, ImageIcon, Pencil, Plus, SearchCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { OptionSelect, Segmented } from "@/components/shared/controls";
import { PersonalMark } from "@/components/shared/display";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTable } from "@/lib/data/use-table";
import { formatDate, todayStr } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { PRIORITY_LABELS, SNAG_STATUS_LABELS, type SnagStatus } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { openFile } from "../files";
import { promoterReport, snagStatus, sortSnags, type Snag } from "./report";
import { SnagForm } from "./snag-form";

const SEVERITY_STYLES = { urgent: "text-destructive", high: "text-warning", medium: "text-muted-foreground", low: "text-muted-foreground" } as const;
const ALL_ROOMS = "__all__";

export function SnagsTab() {
  const { rows, isLoading, error, update } = useTable("snags");
  const house = useTable("house_projects").rows[0];
  const [editing, setEditing] = useState<Snag | null | undefined>(undefined);
  const [status, setStatus] = useState<SnagStatus | "all">("all");
  const [room, setRoom] = useState(ALL_ROOMS);
  const rooms = useMemo(() => [...new Set(rows.map((s) => s.room))].sort((a, b) => a.localeCompare(b, "es")), [rows]);
  const counts = useMemo(() => {
    const c = { open: 0, reported: 0, fixed: 0 };
    for (const s of rows) c[snagStatus(s)] += 1;
    return c;
  }, [rows]);
  // Si la estancia elegida desaparece, el filtro vuelve a todas.
  const activeRoom = rooms.includes(room) ? room : ALL_ROOMS;
  const visible = useMemo(
    () => sortSnags(rows).filter((s) => (status === "all" || s.status === status) && (activeRoom === ALL_ROOMS || s.room === activeRoom)),
    [rows, status, activeRoom],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(promoterReport(house?.name ?? "la vivienda", rows, formatDate(todayStr())));
      toast.success("Lista copiada");
    } catch {
      toast.error("No se ha podido copiar al portapapeles");
    }
  };

  if (isLoading) return <ListSkeleton />;
  if (error) return <LoadError />;

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={SearchCheck}
            title="Sin repasos apuntados"
            description="En la visita de entrega, anota cada defecto por estancia y hazle una foto."
            action={<Button onClick={() => setEditing(null)}><Plus aria-hidden /> Añadir defecto</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Estado"
              className="w-full overflow-x-auto sm:w-fit"
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: `Todos ${rows.length}` },
                { value: "open", label: `Abiertos ${counts.open}` },
                { value: "reported", label: `Reportados ${counts.reported}` },
                { value: "fixed", label: `Resueltos ${counts.fixed}` },
              ]}
            />
            <div className="w-full sm:w-48">
              <OptionSelect
                aria-label="Estancia"
                value={activeRoom}
                onChange={setRoom}
                options={{ [ALL_ROOMS]: "Todas las estancias", ...Object.fromEntries(rooms.map((r) => [r, r])) }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditing(null)}><Plus aria-hidden /> Añadir defecto</Button>
            <Button variant="secondary" disabled={counts.open + counts.reported === 0} onClick={() => void copy()}>
              <ClipboardCopy aria-hidden /> Copiar lista para la promotora
            </Button>
          </div>
          <Card className="gap-0 px-4 py-1 sm:px-5 sm:py-1">
            {visible.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nada con estos filtros.</p>
            ) : (
              <ul className="divide-y">
                {visible.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-3">
                    <div className="min-w-0 flex-1 basis-52">
                      <p className={cn("flex items-center gap-1.5 text-sm font-medium", s.status === "fixed" && "text-muted-foreground line-through")}>
                        <span className="break-words">{s.description}</span>
                        <PersonalMark visibility={s.visibility} />
                      </p>
                      <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                        <span>{s.room}</span>
                        <span className={cn("inline-flex items-center gap-1", SEVERITY_STYLES[s.severity])}>
                          {s.severity === "urgent" || s.severity === "high" ? <AlertTriangle className="size-3" aria-hidden /> : null}
                          Gravedad {PRIORITY_LABELS[s.severity].toLowerCase()}
                        </span>
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-1">
                      {s.photo_path ? (
                        <Button variant="ghost" size="icon" aria-label={`Ver foto: ${s.description}`} onClick={() => s.photo_path && void openFile(s.photo_path)}>
                          <ImageIcon aria-hidden />
                        </Button>
                      ) : null}
                      <div className="w-36">
                        <OptionSelect
                          aria-label={`Estado de ${s.description}`}
                          value={snagStatus(s)}
                          options={SNAG_STATUS_LABELS}
                          onChange={(v) => {
                            update(s.id, { status: v });
                            if (v === "fixed") haptic();
                          }}
                        />
                      </div>
                      <Button variant="ghost" size="icon" aria-label={`Editar: ${s.description}`} onClick={() => setEditing(s)}>
                        <Pencil aria-hidden />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
      {editing !== undefined ? (
        <SnagForm key={editing?.id ?? "new"} item={editing} rooms={rooms} onClose={() => setEditing(undefined)} />
      ) : null}
    </div>
  );
}
