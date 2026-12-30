"use client";

import { Camera, Paperclip, X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/lib/data/provider";
import { openFile } from "./files";

/** Adjunto de un formulario. No sube nada hasta que se guarda. */
export function FileField({
  label, path, file, onFile, onRemove, images = false, error,
}: {
  label: string;
  /** Archivo ya guardado. */
  path: string | null;
  /** Archivo elegido pendiente de subir. */
  file: File | null;
  onFile: (f: File | null) => void;
  onRemove: () => void;
  images?: boolean;
  error?: string;
}) {
  const online = useOnline();
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const accept = images ? "image/jpeg,image/png,image/webp,image/heic,.heic" : "application/pdf,image/jpeg,image/png,image/webp,image/heic,.heic";
  const input = (ref: typeof picker, capture: boolean) => (
    <input
      ref={ref}
      type="file"
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      accept={accept}
      capture={capture ? "environment" : undefined}
      onChange={(e) => {
        onFile(e.target.files?.[0] ?? null);
        e.target.value = "";
      }}
    />
  );
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      {file || path ? (
        <div className="flex items-center gap-2 text-sm">
          {file ? (
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
          ) : (
            <Button type="button" variant="ghost" onClick={() => path && void openFile(path)}>
              <Paperclip aria-hidden /> Ver archivo
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon" className="ml-auto" aria-label="Quitar archivo" onClick={file ? () => onFile(null) : onRemove}>
            <X aria-hidden />
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {images ? (
          <Button type="button" variant="secondary" disabled={!online} onClick={() => camera.current?.click()}>
            <Camera aria-hidden /> Hacer foto
          </Button>
        ) : null}
        <Button type="button" variant="secondary" disabled={!online} onClick={() => picker.current?.click()}>
          <Paperclip aria-hidden /> {file || path ? "Cambiar archivo" : "Elegir archivo"}
        </Button>
      </div>
      {input(picker, false)}
      {images ? input(camera, true) : null}
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-destructive">{error}</p>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {online ? "Máximo 10 MB." : "Sin conexión: para adjuntar archivos necesitas internet. El resto se puede guardar."}
        </p>
      )}
    </div>
  );
}
