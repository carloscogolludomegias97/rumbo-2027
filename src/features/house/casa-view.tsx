"use client";

import { KeyRound, Pencil } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ListSkeleton, LoadError, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/dates";
import { MortgageTab } from "./hipotecas/mortgage-tab";
import { HuchaTab } from "./hucha/hucha-tab";
import { ObjectiveForm } from "./objective-form";
import { SnagsTab } from "./repasos/snags-tab";
import { TramitesTab } from "./tramites/tramites-tab";
import { useHouse } from "./use-house";

const VIEWS = [
  { id: "hucha", label: "Hucha" },
  { id: "hipotecas", label: "Hipotecas" },
  { id: "tramites", label: "Trámites" },
  { id: "repasos", label: "Repasos" },
] as const;

export function CasaView() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Casa />
    </Suspense>
  );
}

function countdown(days: number) {
  if (days > 1) return `Faltan ${days} días`;
  if (days === 1) return "Falta 1 día";
  return days === 0 ? "Las llaves se entregan hoy" : `La fecha de entrega pasó hace ${-days} días`;
}

function Casa() {
  const house = useHouse();
  const params = useSearchParams();
  const requested = params.get("vista");
  const view = VIEWS.find((v) => v.id === requested)?.id ?? "hucha";
  const [editing, setEditing] = useState(false);
  const { project } = house;

  if (!project) {
    return (
      <>
        <PageHeader title="Casa" />
        {house.isLoading ? <ListSkeleton /> : <LoadError onRetry={() => window.location.reload()} />}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={project.name}
        description={
          <span className="nums flex items-center gap-1.5">
            <KeyRound className="size-4 text-casa-ink" aria-hidden />
            {countdown(house.daysLeft)}, entrega prevista el {formatDate(project.target_date)}
          </span>
        }
        actions={
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil aria-hidden /> Editar objetivo
          </Button>
        }
      />
      <Tabs value={view} onValueChange={(v) => window.history.replaceState(null, "", `?vista=${v}`)}>
        <TabsList className="w-full sm:w-fit">
          {VIEWS.map((v) => (
            <TabsTrigger key={v.id} value={v.id}>{v.label}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="hucha"><HuchaTab house={house} /></TabsContent>
        <TabsContent value="hipotecas"><MortgageTab project={project} /></TabsContent>
        <TabsContent value="tramites"><TramitesTab targetDate={project.target_date} /></TabsContent>
        <TabsContent value="repasos"><SnagsTab /></TabsContent>
      </Tabs>
      {editing ? <ObjectiveForm project={project} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
