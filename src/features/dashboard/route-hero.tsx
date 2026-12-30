"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import type { ReactNode } from "react";
import { Money, PROJECT_ICONS, PROJECT_STYLES } from "@/components/shared/display";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatMonth, monthKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { routePath, routeScale, routeTicks, routeY } from "./route-line";
import type { useHouse } from "@/features/house/use-house";
import type { useWedding } from "@/features/wedding/use-wedding";

interface Props {
  today: string;
  house: ReturnType<typeof useHouse>;
  wedding: ReturnType<typeof useWedding>;
}

/** La línea de rumbo: dónde estamos hoy, los pagos por el camino y los dos destinos. */
export function RouteHero({ today, house, wedding }: Props) {
  if (!house.project || !wedding.wedding || !house.progress || !house.budget) return <Skeleton className="h-80 w-full rounded-3xl" />;
  const houseDate = house.project.target_date;
  const weddingDate = wedding.wedding.date;
  const scale = routeScale([houseDate, weddingDate]);
  const now = scale.at(today);
  const stops = [
    ...house.payments.filter((p) => !p.paid_date && p.due_date >= today).map((p) => ({ id: p.id, date: p.due_date, project: "casa" as const })),
    ...wedding.upcomingPayments.filter((p) => p.due_date >= today).map((p) => ({ id: p.id, date: p.due_date, project: "boda" as const })),
  ].filter((s) => s.date <= scale.end);
  const milestones = [
    { project: "casa" as const, date: houseDate, label: house.project.name },
    { project: "boda" as const, date: weddingDate, label: "La boda" },
  ];

  return (
    <Card className="gap-0 overflow-hidden rounded-3xl py-0 sm:py-0">
      <div className="px-4 pt-5 sm:px-7">
        <div
          className="relative h-32 sm:h-44"
          role="img"
          aria-label={`Recorrido hasta la casa (${formatDate(houseDate)}) y la boda (${formatDate(weddingDate)}), con ${stops.length} pagos pendientes por el camino`}
        >
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            <path d={routePath(0, 1)} fill="none" stroke="var(--input)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <motion.path
              d={routePath(0, Math.max(now, 0.001))}
              fill="none"
              stroke="var(--general)"
              strokeWidth="4"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            />
          </svg>
          {stops.map((s) => (
            <Dot key={s.id} x={scale.at(s.date)}>
              <span className={cn("block size-2 rounded-full ring-2 ring-popover", PROJECT_STYLES[s.project].bg)} />
            </Dot>
          ))}
          <Dot x={now}>
            <span className="relative block size-4 rounded-full border-[3px] border-popover bg-general shadow-md" />
            <span className={cn("absolute top-full mt-1 text-xs font-medium whitespace-nowrap", now < 0.06 ? "left-0" : "left-1/2 -translate-x-1/2")}>Hoy</span>
          </Dot>
          {milestones.map((m) => {
            const Icon = PROJECT_ICONS[m.project];
            const x = scale.at(m.date);
            return (
              <Dot key={m.project} x={x}>
                <span className={cn("flex size-9 items-center justify-center rounded-full text-white shadow-lg ring-4 ring-popover sm:size-11", PROJECT_STYLES[m.project].bg)}>
                  <Icon className="size-4 sm:size-5" />
                </span>
                <span className={cn("absolute bottom-full mb-1.5 max-w-28 truncate text-xs font-medium whitespace-nowrap sm:max-w-44 sm:text-sm", x > 0.88 ? "right-0" : "left-1/2 -translate-x-1/2")}>
                  {m.label}
                </span>
              </Dot>
            );
          })}
        </div>
        <div className="nums relative mt-1 h-6 border-t text-xs text-muted-foreground" aria-hidden>
          {routeTicks(scale).map((t) => (
            <span key={t.date} className={cn("absolute top-1.5", t.x > 0 && "-translate-x-1/2", t.label.length === 4 && "font-medium text-foreground")} style={{ left: `${t.x * 100}%` }}>
              {t.label}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4 grid border-t sm:grid-cols-2 sm:divide-x">
        <Destination
          href="/casa" project="casa" days={house.daysLeft} date={houseDate} verb="las llaves"
          ratio={house.progress.ratio}
          detail={<><Money value={house.progress.saved} decimals={0} className="font-medium text-foreground" /> ahorrados de <Money value={house.budget.totalNeeded} decimals={0} /></>}
          note={house.progress.monthlyNeeded > 0 ? <>Hacen falta <Money value={house.progress.monthlyNeeded} decimals={0} /> al mes</> : "Objetivo cubierto"}
        />
        <Destination
          href="/boda" project="boda" days={wedding.daysLeft ?? 0} date={weddingDate} verb="la boda"
          ratio={wedding.totals.committed > 0 ? wedding.totals.paid / wedding.totals.committed : 0}
          detail={<><Money value={wedding.totals.paid} decimals={0} className="font-medium text-foreground" /> pagados de <Money value={wedding.totals.committed} decimals={0} /></>}
          note={<>Presupuesto de <Money value={wedding.wedding.budget_total} decimals={0} /></>}
          className="border-t sm:border-t-0"
        />
      </div>
    </Card>
  );
}

function Dot({ x, children }: { x: number; children: ReactNode }) {
  return (
    <span className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x * 100}%`, top: `${routeY(x) * 100}%` }}>
      {children}
    </span>
  );
}

function Destination({
  href, project, days, date, verb, ratio, detail, note, className,
}: {
  href: string; project: "casa" | "boda"; days: number; date: string; verb: string; ratio: number; detail: ReactNode; note: ReactNode; className?: string;
}) {
  const headline = days > 1 ? `${days} días` : days === 1 ? "Mañana" : days === 0 ? "Hoy" : "Cumplido";
  return (
    <Link href={href} className={cn("group block px-4 py-4 transition-colors hover:bg-accent/50 sm:px-7 sm:py-5", className)}>
      <p className="flex items-baseline justify-between gap-3">
        <span className="nums text-2xl font-semibold tracking-tight sm:text-3xl">{headline}</span>
        <span className={cn("text-sm font-medium", PROJECT_STYLES[project].ink)}>{formatMonth(monthKey(date))}</span>
      </p>
      <p className="text-sm text-muted-foreground">{days > 0 ? `para ${verb}` : formatDate(date, "long")}</p>
      <Progress
        value={Math.round(ratio * 100)}
        aria-label={`Progreso de ${project}`}
        className="mt-3"
        indicatorClassName={PROJECT_STYLES[project].bg}
      />
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
        <span>{detail}</span>
        <span>{note}</span>
      </p>
    </Link>
  );
}
