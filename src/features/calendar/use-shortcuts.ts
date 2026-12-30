"use client";

import { useEffect } from "react";

const BUSY = "input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog], [role=menu], [role=listbox], [role=combobox]";

/** Flechas, T, D, S y M cuando no se está escribiendo ni hay nada abierto. */
export function useShortcuts(handlers: Record<string, () => void>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest(BUSY)) return;
      // En un grupo de opciones las flechas cambian la opción.
      if (e.key.startsWith("Arrow") && e.target instanceof Element && e.target.closest("[role=radiogroup]")) return;
      const run = handlers[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlers]);
}
