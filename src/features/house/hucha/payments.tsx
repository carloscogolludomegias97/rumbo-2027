"use client";

import { AlertTriangle, Check, Clock, HandCoins, Paperclip, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Money, PersonalMark } from "@/components/shared/display";
import { EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, todayStr } from "@/lib/dates";
import type { Tables } from "@/lib/supabase/database.types";
import { openFile } from "../files";
import { PaymentForm } from "./payment-form";

export function Payments({ rows }: { rows: Tables<"house_payments">[] }) {
  const [editing, setEditing] = useState<Tables<"house_payments"> | null | undefined>(undefined);
  const today = useMemo(() => todayStr(), []);
  const sorted = useMemo(() => [...rows].sort((a, b) => a.due_date.localeCompare(b.due_date)), [rows]);

  return (
    <Card className="gap-3 px-4 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Pagos a la promotora</h2>
        <Button size="sm" onClick={() => setEditing(null)}><Plus aria-hidden /> Añadir pago</Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={HandCoins} title="Sin pagos apuntados" description="Añade la reserva y las cuotas del contrato, con el IVA incluido." />
      ) : (
        <ul className="divide-y">
          {sorted.map((p) => {
            const late = !p.paid_date && p.due_date < today;
            return (
              <li key={p.id} className="flex items-center gap-1">
                <button type="button" onClick={() => setEditing(p)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span className="truncate">{p.concept}</span>
                      <PersonalMark visibility={p.visibility} />
                    </span>
                    {p.paid_date ? (
                      <span className="nums flex items-center gap-1 text-xs text-success">
                        <Check className="size-3" aria-hidden />Pagado el {formatDate(p.paid_date)}
                      </span>
                    ) : late ? (
                      <span className="nums flex items-center gap-1 text-xs text-destructive">
                        <AlertTriangle className="size-3" aria-hidden />Vencido el {formatDate(p.due_date)}
                      </span>
                    ) : (
                      <span className="nums flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" aria-hidden />Vence el {formatDate(p.due_date)}
                      </span>
                    )}
                  </span>
                  <Money value={p.amount} className="text-sm font-medium" />
                </button>
                {p.receipt_path ? (
                  <Button variant="ghost" size="icon" aria-label={`Ver justificante de ${p.concept}`} onClick={() => p.receipt_path && void openFile(p.receipt_path)}>
                    <Paperclip aria-hidden />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {editing !== undefined ? (
        <PaymentForm key={editing?.id ?? "new"} item={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </Card>
  );
}
