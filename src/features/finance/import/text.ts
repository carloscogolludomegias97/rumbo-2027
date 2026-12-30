/** Minúsculas, sin acentos y con los espacios colapsados. */
export const normalizeText = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Como normalizeText, pero la puntuación separa palabras. */
export const words = (s: string) => normalizeText(s).replace(/[^a-z0-9]+/g, " ").trim();
