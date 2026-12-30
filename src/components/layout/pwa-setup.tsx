"use client";

import { useEffect } from "react";
import { NAV, SETTINGS } from "./nav";

/**
 * Registra el service worker ya con sesión iniciada y guarda las vistas
 * principales, para que abran sin red aunque no se hayan visitado.
 */
export function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV === "development" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    void (async () => {
      await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      if (cancelled || !navigator.onLine) return;
      registration.active?.postMessage({ type: "CACHE_VIEWS", paths: [...NAV, SETTINGS].map((i) => i.href) });
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
