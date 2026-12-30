import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sin conexión" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Estás sin conexión</h1>
      <p className="mt-2 text-muted-foreground">
        Esta pantalla aún no se había guardado en el dispositivo. Las que ya has abierto siguen funcionando.
      </p>
      {/* Navegación completa a propósito: la sirve la caché del service worker. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-5 w-fit font-medium text-primary underline-offset-4 hover:underline">
        Volver al inicio
      </a>
    </main>
  );
}
