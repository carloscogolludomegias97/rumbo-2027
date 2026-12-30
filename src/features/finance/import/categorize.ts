import { words } from "./text";

interface CategoryLike {
  id: string;
  kind: "income" | "expense";
  keywords: string[];
}
interface HistoryLike {
  description: string;
  kind: "income" | "expense";
  category_id: string | null;
  date: string;
}

/**
 * Primero lo que ya se hizo con la misma descripción; si no, la palabra clave
 * más larga que aparezca como palabra completa.
 */
export function createCategorizer(categories: CategoryLike[], history: HistoryLike[]) {
  const learned = new Map<string, string>();
  for (const t of [...history].sort((a, b) => a.date.localeCompare(b.date))) {
    if (t.category_id) learned.set(`${t.kind}|${words(t.description)}`, t.category_id);
  }
  const keywords = categories
    .flatMap((c) => c.keywords.map((k) => ({ word: words(k), id: c.id, kind: c.kind })))
    .filter((k) => k.word)
    .sort((a, b) => b.word.length - a.word.length);

  return (description: string, kind: "income" | "expense"): string | null => {
    const text = words(description);
    const previous = learned.get(`${kind}|${text}`);
    if (previous && categories.some((c) => c.id === previous && c.kind === kind)) return previous;
    return keywords.find((k) => k.kind === kind && ` ${text} `.includes(` ${k.word} `))?.id ?? null;
  };
}
