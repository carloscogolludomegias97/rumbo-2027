"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  const id = window.setInterval(callback, 30_000);
  return () => window.clearInterval(id);
}

const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** Instante actual con precisión de un minuto. */
export function useNow(): Date {
  return new Date(useSyncExternalStore(subscribe, minute, () => 0));
}
