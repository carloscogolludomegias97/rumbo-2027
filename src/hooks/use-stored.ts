"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "rumbo-stored";

/** Preferencia de interfaz en localStorage, sincronizada entre componentes y pestañas. */
export function useStored<V extends string>(key: string, initial: V): [V, (v: V) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      window.addEventListener(EVENT, cb);
      return () => {
        window.removeEventListener("storage", cb);
        window.removeEventListener(EVENT, cb);
      };
    },
    () => (localStorage.getItem(key) as V | null) ?? initial,
    () => initial,
  );
  const set = useCallback(
    (v: V) => {
      localStorage.setItem(key, v);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}
