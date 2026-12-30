"use client";

import { Landmark, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { houseBudget } from "@/lib/calc/house";
import { useTable } from "@/lib/data/use-table";
import { formatNumber } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { Comparator } from "./comparator";
import { MortgageDetail } from "./mortgage-detail";
import { OfferForm } from "./offer-form";
import { OfferList } from "./offer-list";
import { evaluateOffer, type Offer } from "./offers";

export function MortgageTab({ project }: { project: Tables<"house_projects"> }) {
  const { rows, isLoading, error, update } = useTable("mortgage_offers");
  const [editing, setEditing] = useState<Offer | null | undefined>(undefined);
  const [delta, setDelta] = useState(0);
  const [toggles, setToggles] = useState<Record<string, Record<number, boolean>>>({});
  const [picked, setPicked] = useState<string[] | null>(null);
  const principal = useMemo(() => houseBudget(project).mortgagePrincipal, [project]);

  const sorted = useMemo(
    () => [...rows].sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.created_at.localeCompare(b.created_at)),
    [rows],
  );
  // El color sigue a la oferta: se asigna por antigüedad, no por el orden visible.
  const colorIndex = useMemo(
    () => new Map([...rows].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((o, i) => [o.id, i])),
    [rows],
  );
  const items = useMemo(
    () => sorted.map((o) => evaluateOffer(o, colorIndex.get(o.id) ?? 0, delta, toggles[o.id] ?? {})),
    [sorted, colorIndex, delta, toggles],
  );
  const selected = useMemo(() => {
    const chosen = items.filter((i) => picked?.includes(i.offer.id));
    return picked && chosen.length > 0 ? chosen : items.slice(0, 3);
  }, [items, picked]);

  const variable = rows.some((o) => o.type !== "fixed");
  const simulating = delta !== 0 || Object.keys(toggles).length > 0;

  if (isLoading) return <ListSkeleton />;
  if (error) return <LoadError />;

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Landmark}
            title="Aún no hay ofertas"
            description="Apunta las condiciones que os dé cada banco para compararlas."
            action={<Button onClick={() => setEditing(null)}><Plus aria-hidden /> Añadir oferta</Button>}
          />
        </Card>
      ) : (
        <>
          {variable ? (
            <Card className="gap-2 px-4 sm:px-5">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">¿Y si el euríbor sube?</h2>
                <p className="nums text-sm font-medium">
                  {delta === 0 ? "Sin cambios" : `${delta > 0 ? "+" : ""}${formatNumber(delta, 2)} puntos`}
                </p>
              </div>
              <Slider min={-1} max={4} step={0.25} value={[delta]} onValueChange={([v]) => setDelta(v)} aria-label="Variación del euríbor en puntos" />
              <p className="text-xs text-muted-foreground">Recalcula las ofertas mixtas y variables sin guardar nada.</p>
            </Card>
          ) : null}
          <OfferList
            items={items}
            selected={selected.map((s) => s.offer.id)}
            simulating={simulating}
            onAdd={() => setEditing(null)}
            onEdit={(o) => {
              // Al editar, la simulación de productos de esa oferta deja de valer.
              setToggles((t) => Object.fromEntries(Object.entries(t).filter(([id]) => id !== o.id)));
              setEditing(o);
            }}
            onFavorite={(o) => update(o.id, { is_favorite: !o.is_favorite })}
            onToggleBonus={(id, index, on) => setToggles((t) => ({ ...t, [id]: { ...t[id], [index]: on } }))}
            onSelect={(id, on) => {
              const current = selected.map((s) => s.offer.id);
              setPicked(on ? [...current, id].slice(-3) : current.filter((x) => x !== id));
            }}
            onReset={() => {
              setToggles({});
              setDelta(0);
            }}
          />
          <Comparator items={items} />
          <MortgageDetail items={selected} />
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Es una simulación orientativa: las condiciones definitivas son las de la FEIN que entregue el banco.
      </p>
      {editing !== undefined ? (
        <OfferForm
          key={editing?.id ?? "new"}
          item={editing}
          principal={principal}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </div>
  );
}
