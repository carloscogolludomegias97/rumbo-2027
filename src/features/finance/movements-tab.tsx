"use client";

import { FileUp, Receipt, Search, Tags } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Money, PersonalMark } from "@/components/shared/display";
import { OptionSelect } from "@/components/shared/controls";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { totals } from "@/lib/calc/finance";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { formatDate } from "@/lib/dates";
import { CategoryIcon } from "./category-icons";
import { capitalize, inScope, type Scope } from "./helpers";
import { normalizeText } from "./import/text";

const PAGE = 60;

export function MovementsTab({
  scope, onAdd, onEdit, onCategories,
}: { scope: Scope; onAdd: () => void; onEdit: (t: Row<"transactions">) => void; onCategories: () => void }) {
  const { members, nameOf } = useSession();
  const { rows: tx } = useTable("transactions");
  const { rows: categories } = useTable("categories");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [kind, setKind] = useState("all");
  const [person, setPerson] = useState("all");
  const [limit, setLimit] = useState(PAGE);

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const scoped = useMemo(() => inScope(tx, scope), [tx, scope]);
  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return scoped
      .filter(
        (t) =>
          (category === "all" || (t.category_id ?? "none") === category) &&
          (kind === "all" || t.kind === kind) &&
          (person === "all" || (t.paid_by ?? "common") === person) &&
          (!q || normalizeText(`${t.description} ${byId.get(t.category_id ?? "")?.name ?? ""}`).includes(q)),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }, [scoped, query, category, kind, person, byId]);

  const days = useMemo(() => {
    const map = new Map<string, Row<"transactions">[]>();
    for (const t of filtered) map.set(t.date, [...(map.get(t.date) ?? []), t]);
    return [...map];
  }, [filtered]);
  // Corta por días completos para que el total de cada día sea correcto.
  const visible: typeof days = [];
  for (let i = 0, n = 0; i < days.length && n < limit; n += days[i][1].length, i++) visible.push(days[i]);

  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setLimit(PAGE);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCategories}>
          <Tags aria-hidden /> Categorías
        </Button>
        <Button variant="outline" asChild>
          <Link href="/finanzas/importar">
            <FileUp aria-hidden /> Importar extracto
          </Link>
        </Button>
      </div>
      {scoped.length === 0 ? (
        <Card>
          <EmptyState
            icon={Receipt}
            title="No hay movimientos"
            description="Añade uno a mano o importa el extracto de tu banco."
            action={<Button onClick={onAdd}>Añadir movimiento</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="relative col-span-2 md:col-span-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" aria-label="Buscar movimientos" placeholder="Buscar" className="pl-9" value={query} onChange={(e) => filter(setQuery)(e.target.value)} />
            </div>
            <div className="col-span-2 md:col-span-1">
              <OptionSelect
                value={category}
                onChange={filter(setCategory)}
                options={{ all: "Todas las categorías", none: "Sin categoría", ...Object.fromEntries(categories.map((c) => [c.id, c.name])) }}
              />
            </div>
            <OptionSelect value={kind} onChange={filter(setKind)} options={{ all: "Gastos e ingresos", expense: "Gastos", income: "Ingresos" }} />
            <OptionSelect
              value={person}
              onChange={filter(setPerson)}
              options={{ all: "Cualquier persona", ...Object.fromEntries(members.map((m) => [m.id, nameOf(m.id)])), common: "Cuenta común" }}
            />
          </div>
          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={Search} title="Nada coincide" description="Prueba con otra búsqueda o quita algún filtro." />
            </Card>
          ) : (
            <Card className="gap-0 py-0 sm:py-0">
              {visible.map(([date, items]) => (
                <section key={date} className="border-b last:border-b-0">
                  <h3 className="flex justify-between gap-3 px-4 pt-3 pb-1 text-sm font-semibold sm:px-5">
                    <span>{capitalize(formatDate(date, "long"))}</span>
                    <Money value={totals(items).net} signed className="text-muted-foreground" />
                  </h3>
                  <ul className="divide-y">
                    {items.map((t) => {
                      const c = byId.get(t.category_id ?? "");
                      return (
                        <li key={t.id}>
                          <button type="button" onClick={() => onEdit(t)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-accent sm:px-5">
                            <CategoryIcon category={c} />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5">
                                <span className="truncate">{t.description}</span>
                                <PersonalMark visibility={t.visibility} />
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {c?.name ?? "Sin categoría"}
                                {t.visibility === "shared" ? `, ${t.paid_by ? nameOf(t.paid_by) : "Cuenta común"}` : ""}
                              </span>
                            </span>
                            <Money
                              value={t.kind === "income" ? t.amount : -t.amount}
                              signed={t.kind === "income"}
                              className={t.kind === "income" ? "font-medium text-success" : "font-medium"}
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </Card>
          )}
          {visible.length < days.length ? (
            <Button variant="secondary" className="w-full" onClick={() => setLimit(limit + PAGE)}>
              Ver más
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
