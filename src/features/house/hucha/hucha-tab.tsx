"use client";

import { ListSkeleton } from "@/components/shared/page";
import { Stat } from "@/components/shared/display";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { REGIONS } from "@/lib/templates/regions";
import type { useHouse } from "../use-house";
import { Contributions } from "./contributions";
import { MoneyBreakdown } from "./money-breakdown";
import { Payments } from "./payments";
import { SavingsChart } from "./savings-chart";

export function HuchaTab({ house }: { house: ReturnType<typeof useHouse> }) {
  const { project, budget, progress, contributions, payments, isLoading } = house;
  if (isLoading || !project || !budget || !progress) return <ListSkeleton />;
  const taxName = REGIONS.find((r) => r.id === project.region)?.taxName ?? "IVA";

  return (
    <div className="space-y-4">
      <Card className="gap-5 px-4 sm:px-5">
        <div>
          <p className="text-sm text-muted-foreground">Dinero propio necesario hasta entrar a vivir</p>
          <p className="nums text-3xl font-semibold tracking-tight">{formatMoney(budget.totalNeeded)}</p>
        </div>
        <MoneyBreakdown budget={budget} saved={progress.saved} taxName={taxName} />
        <div className="grid grid-cols-2 gap-4 border-t pt-4 md:grid-cols-5">
          <Stat label="Ahorrado" value={formatMoney(progress.saved)} />
          <Stat label="Pagado a la promotora" value={formatMoney(progress.paid)} />
          <Stat label="Disponible ahora" value={formatMoney(progress.available)} />
          <Stat label="Falta" value={formatMoney(progress.remaining)} />
          <Stat
            label="Necesario al mes"
            value={formatMoney(progress.monthlyNeeded)}
            note={progress.remaining === 0 ? "Objetivo cubierto" : progress.monthsLeft > 0 ? `Quedan ${progress.monthsLeft} meses` : "La fecha ya ha llegado"}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Los pagos a la promotora salen de la hucha y ya forman parte de este total, así que no se suman dos veces.
        </p>
        <p className="text-xs text-muted-foreground">
          Los porcentajes de {taxName} y AJD de cada comunidad son orientativos: confírmalos con la oficina tributaria autonómica.
        </p>
      </Card>
      <SavingsChart contributions={contributions} total={budget.totalNeeded} targetDate={project.target_date} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Contributions rows={contributions} />
        <Payments rows={payments} />
      </div>
    </div>
  );
}
