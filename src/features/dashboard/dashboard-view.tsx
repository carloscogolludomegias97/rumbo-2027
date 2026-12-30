"use client";

import { CalendarDays, CircleCheck, CreditCard } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Money, PersonalMark, PROJECT_STYLES, Stat } from "@/components/shared/display";
import { EmptyState, ListSkeleton, LoadError, PageHeader } from "@/components/shared/page";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useHouse } from "@/features/house/use-house";
import { TaskRow } from "@/features/tasks/task-row";
import { useWedding } from "@/features/wedding/use-wedding";
import { inMonth, occurrences, totals, yearSeries } from "@/lib/calc/finance";
import { expandEvents } from "@/lib/calendar/expand";
import { useSession } from "@/lib/data/session";
import type { Row } from "@/lib/data/tables";
import { useTable } from "@/lib/data/use-table";
import { addDaysStr, addMonthsStr, formatDate, formatMonth, formatTime, monthKey, relativeDay, todayStr, toDateStr, zonedToUtc } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { RouteHero } from "./route-hero";

const TaskForm = dynamic(() => import("@/features/tasks/task-form").then((m) => m.TaskForm));
const SavingsChart = dynamic(() => import("./savings-chart").then((m) => m.SavingsChart), {
  ssr: false, loading: () => <Skeleton className="h-28 w-full rounded-xl" />,
});

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function DashboardView() {
  const { me } = useSession();
  const today = useMemo(() => todayStr(), []);
  const house = useHouse();
  const wedding = useWedding();
  if (house.error && !house.project) return <LoadError onRetry={() => window.location.reload()} />;
  return (
    <>
      <PageHeader title={`Hola, ${me.name}`} description={capitalize(formatDate(today, "long"))} />
      <div className="space-y-4">
        <RouteHero today={today} house={house} wedding={wedding} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
          <div className="space-y-4">
            <TodayTasks today={today} />
            <MonthCard today={today} />
          </div>
          <div className="space-y-4">
            <NextEvents today={today} />
            <NextPayments today={today} house={house} wedding={wedding} />
          </div>
        </div>
      </div>
    </>
  );
}

function Panel({ title, href, link, children }: { title: string; href: string; link: string; children: ReactNode }) {
  return (
    <Card className="gap-2 px-4 sm:px-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <Link href={href} className="-my-2 py-2 text-sm text-primary underline-offset-4 hover:underline">
          {link}
        </Link>
      </div>
      {children}
    </Card>
  );
}

function TodayTasks({ today }: { today: string }) {
  const { rows, isLoading } = useTable("tasks");
  const { userId } = useSession();
  const [editing, setEditing] = useState<Row<"tasks"> | null>(null);
  const { list, overdue } = useMemo(() => {
    const due = rows
      .filter((t) => t.status !== "done" && t.due_date && t.due_date <= today && (t.assignee_id === null || t.assignee_id === userId))
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "") || a.position - b.position);
    return { list: due, overdue: due.filter((t) => t.due_date && t.due_date < today).length };
  }, [rows, today, userId]);
  return (
    <Panel title="Para hoy" href="/tareas" link="Ver tareas">
      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : list.length === 0 ? (
        <EmptyState icon={CircleCheck} title="Nada pendiente para hoy" className="py-7" />
      ) : (
        <>
          {overdue > 0 ? <p className="text-sm text-warning">{overdue === 1 ? "1 viene de días anteriores" : `${overdue} vienen de días anteriores`}</p> : null}
          <ul className="-mx-4 divide-y sm:-mx-5">
            {list.slice(0, 6).map((t) => (
              <li key={t.id}>
                <TaskRow task={t} onOpen={() => setEditing(t)} />
              </li>
            ))}
          </ul>
          {list.length > 6 ? <p className="text-sm text-muted-foreground">Y {list.length - 6} más</p> : null}
        </>
      )}
      {editing ? <TaskForm open task={editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </Panel>
  );
}

function NextEvents({ today }: { today: string }) {
  const { rows, isLoading } = useTable("events");
  const list = useMemo(() => {
    const from = zonedToUtc(today);
    return expandEvents(rows, from, zonedToUtc(addDaysStr(today, 14))).slice(0, 5);
  }, [rows, today]);
  return (
    <Panel title="Próximos eventos" href="/calendario" link="Ver calendario">
      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : list.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Dos semanas despejadas" className="py-7" />
      ) : (
        <ul className="divide-y">
          {list.map((o) => {
            const day = toDateStr(o.start) < today ? today : toDateStr(o.start);
            return (
              <li key={o.key} className="flex min-h-13 items-center gap-3 py-2">
                <span className={cn("h-8 w-1 shrink-0 rounded-full", PROJECT_STYLES[o.event.project].bg)} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{o.event.title}</span>
                    <PersonalMark visibility={o.event.visibility} />
                  </p>
                  {o.event.location ? <p className="truncate text-sm text-muted-foreground">{o.event.location}</p> : null}
                </div>
                <p className="nums shrink-0 text-right text-sm">
                  {relativeDay(day, today)}
                  <span className="block text-muted-foreground">{o.event.all_day ? "Todo el día" : formatTime(o.start)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function MonthCard({ today }: { today: string }) {
  const { rows, isLoading } = useTable("transactions");
  const month = monthKey(today);
  const { current, cumulative, series } = useMemo(() => {
    const done = rows.filter((t) => t.date <= today);
    // Últimos seis meses, acumulados.
    let sum = 0;
    const points = Array.from({ length: 6 }, (_, i) => monthKey(addMonthsStr(`${month}-01`, i - 5))).map((m) => {
      sum += totals(inMonth(done, m)).net;
      return { month: m, value: Math.round(sum * 100) / 100 };
    });
    const year = Number(month.slice(0, 4));
    return { current: totals(inMonth(done, month)), cumulative: yearSeries(done, year)[11].cumulative, series: points };
  }, [rows, today, month]);
  return (
    <Panel title={capitalize(formatMonth(month))} href="/finanzas" link="Ver finanzas">
      {isLoading ? (
        <ListSkeleton rows={2} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 py-1 sm:grid-cols-4">
            <Stat label="Ingresos" value={<Money value={current.income} decimals={0} />} />
            <Stat label="Gastos" value={<Money value={current.expense} decimals={0} />} />
            <Stat label="Balance del mes" value={<Money value={current.net} decimals={0} signed className={current.net < 0 ? "text-destructive" : undefined} />} />
            <Stat label={`Ahorro en ${month.slice(0, 4)}`} value={<Money value={cumulative} decimals={0} signed />} />
          </div>
          <SavingsChart data={series} />
        </>
      )}
    </Panel>
  );
}

function NextPayments({ today, house, wedding }: { today: string; house: ReturnType<typeof useHouse>; wedding: ReturnType<typeof useWedding> }) {
  const recurring = useTable("recurring");
  const list = useMemo(() => {
    const limit = addDaysStr(today, 30);
    const names = new Map(wedding.items.map((i) => [i.id, i.vendor || i.name]));
    return [
      ...recurring.rows
        .filter((r) => r.kind === "expense")
        .flatMap((r) => occurrences(r, today, limit).map((date) => ({ key: `${r.id}${date}`, date, label: r.name, amount: r.amount, project: "general" as const, href: "/finanzas?vista=recurrentes" }))),
      ...wedding.upcomingPayments.filter((p) => p.due_date <= limit).map((p) => ({ key: p.id, date: p.due_date, label: `${names.get(p.item_id) ?? "Boda"}: ${p.concept}`, amount: p.amount, project: "boda" as const, href: "/boda?vista=pagos" })),
      ...house.payments.filter((p) => !p.paid_date && p.due_date <= limit).map((p) => ({ key: p.id, date: p.due_date, label: p.concept, amount: p.amount, project: "casa" as const, href: "/casa" })),
    ].sort((a, b) => a.date.localeCompare(b.date));
  }, [recurring.rows, wedding.items, wedding.upcomingPayments, house.payments, today]);
  const total = list.reduce((n, p) => n + p.amount, 0);
  return (
    <Panel title="Pagos de los próximos 30 días" href="/finanzas?vista=recurrentes" link="Ver todos">
      {recurring.isLoading ? (
        <ListSkeleton rows={3} />
      ) : list.length === 0 ? (
        <EmptyState icon={CreditCard} title="Ningún pago a la vista" className="py-7" />
      ) : (
        <>
          <p className="text-sm text-muted-foreground"><Money value={total} className="font-medium text-foreground" /> en total</p>
          <ul className="divide-y">
            {list.slice(0, 6).map((p) => (
              <li key={p.key}>
                <Link href={p.href} className="flex min-h-12 items-center gap-3 py-2 text-sm">
                  <span className={cn("size-2 shrink-0 rounded-full", PROJECT_STYLES[p.project].bg)} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{p.label}</span>
                  <span className={cn("shrink-0", p.date < today ? "text-destructive" : "text-muted-foreground")}>{relativeDay(p.date, today)}</span>
                  <Money value={p.amount} className="w-24 text-right font-medium" />
                </Link>
              </li>
            ))}
          </ul>
          {list.length > 6 ? <p className="text-sm text-muted-foreground">Y {list.length - 6} más</p> : null}
        </>
      )}
    </Panel>
  );
}
