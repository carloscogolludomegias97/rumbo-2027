"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { OptionSelect, VisibilityToggle } from "@/components/shared/controls";
import { Field, FormDrawer } from "@/components/shared/form-drawer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIsDesktop } from "@/hooks/use-media";
import { useSession } from "@/lib/data/session";
import { useTable } from "@/lib/data/use-table";
import { PRIORITY_LABELS, SNAG_STATUS_LABELS } from "@/lib/labels";
import { snagSchema } from "@/lib/schemas/house";
import { FileField } from "../file-field";
import { deleteFile } from "../files";
import { useAttachment } from "../use-attachment";
import { snagStatus, type Snag } from "./report";

const ROOMS = ["Entrada", "Salón", "Cocina", "Baño", "Dormitorio principal", "Dormitorio", "Terraza", "Trastero", "Garaje"];

export function SnagForm({ item, rooms, onClose }: { item: Snag | null; rooms: string[]; onClose: () => void }) {
  const { create, update, remove } = useTable("snags");
  const { household } = useSession();
  const desktop = useIsDesktop();
  const listId = useId();
  const [room, setRoom] = useState(item?.room ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [severity, setSeverity] = useState(item?.severity ?? "medium");
  const [status, setStatus] = useState(item ? snagStatus(item) : "open");
  const [visibility, setVisibility] = useState(item?.visibility ?? "shared");
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});
  const attachment = useAttachment(item?.photo_path ?? null, household.id, true);

  const submit = async () => {
    const result = snagSchema.safeParse({ visibility, room, description, severity, status });
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    await attachment.save((photo_path) => {
      if (item) update(item.id, { ...result.data, photo_path });
      else create({ ...result.data, photo_path });
      onClose();
      toast.success(item ? "Cambios guardados" : "Defecto añadido");
    });
  };

  return (
    <FormDrawer
      open
      onOpenChange={(o) => !o && onClose()}
      title={item ? "Editar defecto" : "Nuevo defecto"}
      submitLabel={attachment.uploading ? "Subiendo foto" : item ? "Guardar cambios" : "Añadir defecto"}
      onSubmit={() => void submit()}
      deleteTarget="este defecto y su foto"
      onDelete={item ? () => {
        remove(item.id);
        void deleteFile(item.photo_path);
        onClose();
        toast.success("Defecto eliminado");
      } : undefined}
    >
      <Field label="Estancia" error={errors.room?.[0]}>
        {(a) => <Input {...a} list={listId} value={room} onChange={(e) => setRoom(e.target.value)} />}
      </Field>
      <datalist id={listId}>
        {[...new Set([...rooms, ...ROOMS])].map((r) => <option key={r} value={r} />)}
      </datalist>
      <Field label="Descripción" error={errors.description?.[0]}>
        {(a) => <Textarea {...a} autoFocus={desktop} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Gravedad" error={errors.severity?.[0]}>
          {(a) => <OptionSelect {...a} value={severity} onChange={setSeverity} options={PRIORITY_LABELS} />}
        </Field>
        <Field label="Estado" error={errors.status?.[0]}>
          {(a) => <OptionSelect {...a} value={status} onChange={setStatus} options={SNAG_STATUS_LABELS} />}
        </Field>
      </div>
      <FileField label="Foto" {...attachment.field} />
      <VisibilityToggle value={visibility} onChange={setVisibility} ownerId={item?.created_by} />
    </FormDrawer>
  );
}
