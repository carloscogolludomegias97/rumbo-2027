"use client";

import { Plus, Trash2 } from "lucide-react";
import { NumberInput } from "@/components/shared/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export interface BonusDraft {
  key: string;
  name: string;
  reduction: number | null;
  annualCost: number | null;
  enabled: boolean;
}

// Valores de partida habituales; cada banco fija los suyos.
const PRESETS = [
  { name: "Nómina", reduction: 0.3, annualCost: 0 },
  { name: "Seguro de hogar", reduction: 0.1, annualCost: 300 },
  { name: "Seguro de vida", reduction: 0.2, annualCost: 350 },
  { name: "Plan de pensiones", reduction: 0.1, annualCost: 0 },
  { name: "Alarma", reduction: 0.1, annualCost: 450 },
];

export function BonusEditor({
  value, onChange, error,
}: { value: BonusDraft[]; onChange: (v: BonusDraft[]) => void; error?: string }) {
  const add = (b: Omit<BonusDraft, "key" | "enabled">) =>
    onChange([...value, { ...b, key: crypto.randomUUID(), enabled: true }]);
  const set = (key: string, patch: Partial<BonusDraft>) =>
    onChange(value.map((b) => (b.key === key ? { ...b, ...patch } : b)));

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">Bonificaciones</legend>
      {value.map((b) => (
        <div key={b.key} className="space-y-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <Switch checked={b.enabled} onCheckedChange={(v) => set(b.key, { enabled: v })} aria-label={`Activar ${b.name || "producto"}`} />
            <Input aria-label="Nombre del producto" value={b.name} onChange={(e) => set(b.key, { name: e.target.value })} />
            <Button type="button" variant="ghost" size="icon" aria-label={`Quitar ${b.name || "producto"}`} onClick={() => onChange(value.filter((x) => x.key !== b.key))}>
              <Trash2 aria-hidden />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <label>
              Rebaja del tipo
              <NumberInput suffix="puntos" className="pr-16" value={b.reduction} onChange={(n) => set(b.key, { reduction: n })} />
            </label>
            <label>
              Coste al año
              <NumberInput value={b.annualCost} onChange={(n) => set(b.key, { annualCost: n })} />
            </label>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {PRESETS.filter((p) => !value.some((b) => b.name === p.name)).map((p) => (
          <Button key={p.name} type="button" size="sm" variant="secondary" onClick={() => add(p)}>
            <Plus aria-hidden /> {p.name}
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={() => add({ name: "", reduction: null, annualCost: 0 })}>
          <Plus aria-hidden /> Otro
        </Button>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </fieldset>
  );
}
