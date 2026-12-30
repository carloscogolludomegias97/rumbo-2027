"use client";

import { PiggyBank, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Money, PersonalMark } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSession } from "@/lib/data/session";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { ContributionForm } from "./contribution-form";

export function Contributions({ rows }: { rows: Tables<"house_contributions">[] }) {
  const { nameOf } = useSession();
  const [editing, setEditing] = useState<Tables<"house_contributions"> | null | undefined>(undefined);
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => [...rows].sort((a, b) => b.date.localeCompare(a.date)), [rows]);
  const totals = useMemo(() => {
    const map = new Map<string | null, number>();
    for (const c of rows) map.set(c.contributed_by, (map.get(c.contributed_by) ?? 0) + c.amount);
    return [...map];
  }, [rows]);
  const who = (id: string | null) => (id === null ? "Conjunta" : nameOf(id));

  return (
    <Card className="gap-3 px-4 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Aportaciones</h2>
        <Button size="sm" onClick={() => setEditing(null)}><Plus aria-hidden /> Añadir aportación</Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={PiggyBank} title="La hucha está vacía" description="Apunta lo que ya tenéis ahorrado para la casa." />
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {totals.map(([id, total]) => (
              <div key={id ?? "both"} className="flex gap-2">
                <dt className="text-muted-foreground">{who(id)}</dt>
                <dd className="nums font-medium">{formatMoney(total)}</dd>
              </div>
            ))}
          </dl>
          <ul className="divide-y">
            {(all ? sorted : sorted.slice(0, 6)).map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setEditing(c)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span className="truncate">{c.note || (c.amount < 0 ? "Retirada" : "Aportación")}</span>
                      <PersonalMark visibility={c.visibility} />
                    </span>
                    <span className="nums block text-xs text-muted-foreground">
                      {formatDate(c.date)}, {who(c.contributed_by)}{c.amount < 0 ? ", retirada" : ""}
                    </span>
                  </span>
                  <Money value={c.amount} signed className="text-sm font-medium" />
                </button>
              </li>
            ))}
          </ul>
          {sorted.length > 6 ? (
            <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)}>{all ? "Ver menos" : `Ver las ${sorted.length}`}</Button>
          ) : null}
        </>
      )}
      {editing !== undefined ? (
        <ContributionForm key={editing?.id ?? "new"} item={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </Card>
  );
}
