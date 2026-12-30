"use client";

import { Pencil, Plus, RotateCcw, Star } from "lucide-react";
import { PersonalMark } from "@/components/shared/display";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { formatMoney, formatNumber } from "@/lib/format";
import { MORTGAGE_TYPE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Evaluated, Offer } from "./offers";

export function OfferList({
  items, selected, simulating, onAdd, onEdit, onFavorite, onToggleBonus, onSelect, onReset,
}: {
  items: Evaluated[];
  selected: string[];
  simulating: boolean;
  onAdd: () => void;
  onEdit: (o: Offer) => void;
  onFavorite: (o: Offer) => void;
  onToggleBonus: (offerId: string, index: number, on: boolean) => void;
  onSelect: (offerId: string, on: boolean) => void;
  onReset: () => void;
}) {
  return (
    <Card className="gap-2 px-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Ofertas</h2>
        <div className="flex gap-2">
          {simulating ? (
            <Button size="sm" variant="ghost" onClick={onReset}><RotateCcw aria-hidden /> Deshacer simulación</Button>
          ) : null}
          <Button size="sm" onClick={onAdd}><Plus aria-hidden /> Añadir oferta</Button>
        </div>
      </div>
      <ul className="divide-y">
        {items.map(({ offer, color, bonuses }) => (
          <li key={offer.id} className="py-3">
            <div className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <span className="truncate">{offer.bank}</span>
                  <PersonalMark visibility={offer.visibility} />
                </p>
                <p className="nums text-xs text-muted-foreground">
                  {MORTGAGE_TYPE_LABELS[offer.type]}, {formatMoney(offer.principal, { decimals: 0 })} a {formatNumber(offer.term_years)} años
                </p>
              </div>
              <Button variant="ghost" size="icon" aria-label={`Favorita: ${offer.bank}`} aria-pressed={offer.is_favorite} onClick={() => onFavorite(offer)}>
                <Star className={cn(offer.is_favorite && "fill-current text-warning")} aria-hidden />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Editar la oferta de ${offer.bank}`} onClick={() => onEdit(offer)}>
                <Pencil aria-hidden />
              </Button>
            </div>
            {offer.notes ? <p className="mt-1 text-xs text-muted-foreground">{offer.notes}</p> : null}
            {items.length > 1 ? (
              <label className="flex min-h-9 w-fit cursor-pointer items-center gap-2 text-xs pointer-coarse:min-h-11">
                <Checkbox checked={selected.includes(offer.id)} onCheckedChange={(v) => onSelect(offer.id, v === true)} />
                Ver en las gráficas (hasta 3)
              </label>
            ) : null}
            {bonuses.length > 0 ? (
              <ul className="flex flex-wrap gap-x-5">
                {bonuses.map((b, i) => (
                  <li key={i}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs pointer-coarse:min-h-11">
                      <Switch checked={b.enabled} onCheckedChange={(v) => onToggleBonus(offer.id, i, v)} />
                      <span>{b.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}
