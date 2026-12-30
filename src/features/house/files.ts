"use client";

import { toast } from "sonner";
import { getBrowserClient } from "@/lib/supabase/client";

const BUCKET = "receipts";
const MAX_BYTES = 10 * 1024 * 1024;

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

/** Algunos navegadores no informan el tipo de los HEIC: se deduce de la extensión. */
function contentType(file: File) {
  if (Object.values(TYPES).includes(file.type)) return file.type;
  return TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? "";
}

export function checkFile(file: File, imagesOnly: boolean): string | null {
  const type = contentType(file);
  if (!type || (imagesOnly && !type.startsWith("image/"))) {
    return imagesOnly ? "Usa una imagen JPG, PNG, WEBP o HEIC" : "Usa un PDF, JPG, PNG, WEBP o HEIC";
  }
  return file.size > MAX_BYTES ? "El archivo no puede superar los 10 MB" : null;
}

function safeFileName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "-").slice(-80);
}

/** Devuelve la ruta guardada, o null si falla (ya avisado). */
export async function uploadFile(householdId: string, file: File): Promise<string | null> {
  const path = `${householdId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  try {
    const { error } = await getBrowserClient().storage.from(BUCKET).upload(path, file, { contentType: contentType(file) });
    if (!error) return path;
  } catch {
    // Fallo de red: mismo aviso.
  }
  toast.error("No se ha podido subir el archivo. Inténtalo de nuevo.");
  return null;
}

export async function deleteFile(path: string | null) {
  if (!path) return;
  try {
    const { error } = await getBrowserClient().storage.from(BUCKET).remove([path]);
    if (error) toast.error("No se ha podido borrar el archivo guardado");
  } catch {
    toast.error("No se ha podido borrar el archivo guardado");
  }
}

export async function openFile(path: string) {
  if (!navigator.onLine) {
    toast.error("Sin conexión. El archivo solo se puede abrir con internet.");
    return;
  }
  // La pestaña se abre ya, dentro del gesto, para que el navegador no la bloquee.
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  const { data, error } = await getBrowserClient().storage.from(BUCKET).createSignedUrl(path, 60);
  if (error || !data) {
    tab?.close();
    toast.error("No se ha podido abrir el archivo");
  } else if (tab) tab.location.href = data.signedUrl;
  else window.location.assign(data.signedUrl);
}
