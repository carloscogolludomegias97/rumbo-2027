"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "rumbo-preferencia";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** Preferencia de vista recordada en este dispositivo. `null` si nunca se eligió. */
export function useStored<V extends string>(key: string, allowed: readonly V[]): [V | null, (value: V) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key),
    () => null,
  );
  const set = useCallback(
    (value: V) => {
      window.localStorage.setItem(key, value);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [allowed.find((v) => v === raw) ?? null, set];
}
