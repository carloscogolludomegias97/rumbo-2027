"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { checkFile, deleteFile, uploadFile } from "./files";

/** Estado de un adjunto: sube al guardar y borra del almacén el que se sustituye. */
export function useAttachment(initial: string | null, householdId: string, imagesOnly: boolean) {
  const [path, setPath] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const busy = useRef(false);

  const save = async (commit: (path: string | null) => void) => {
    if (busy.current) return;
    busy.current = true;
    let next = path;
    if (file) {
      if (!navigator.onLine) {
        toast.error("Sin conexión. Quita el archivo para guardar, o espera a tener internet.");
        busy.current = false;
        return;
      }
      setUploading(true);
      next = await uploadFile(householdId, file);
      setUploading(false);
      if (!next) {
        busy.current = false;
        return;
      }
    }
    commit(next);
    if (initial && initial !== next) void deleteFile(initial);
    busy.current = false;
  };

  return {
    uploading,
    save,
    field: {
      path,
      file,
      error,
      images: imagesOnly,
      onFile: (f: File | null) => {
        const problem = f ? checkFile(f, imagesOnly) : null;
        setError(problem ?? undefined);
        setFile(problem ? null : f);
      },
      onRemove: () => setPath(null),
    },
  };
}
