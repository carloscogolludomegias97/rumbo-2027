import { addMonthsStr, diffDays } from "@/lib/dates";

/** Forma de la ruta: avanza de izquierda a derecha subiendo con una ondulación suave. */
export const routeY = (x: number) => 0.8 - 0.55 * x + 0.12 * Math.sin(x * Math.PI * 3);

export interface RouteScale {
  start: string;
  end: string;
  at: (date: string) => number;
}

/** De enero de 2027 (o el primer hito, si es anterior) a un poco después del último. */
export function routeScale(milestones: string[]): RouteScale {
  const start = ["2027-01-01", ...milestones].sort()[0];
  const last = [...milestones, "2027-12-31"].sort().reverse()[0];
  const end = addMonthsStr(last, 1);
  const span = diffDays(start, end);
  return { start, end, at: (date) => Math.min(1, Math.max(0, diffDays(start, date) / span)) };
}

export function routePath(from: number, to: number, width = 1000, height = 100, steps = 80) {
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / steps;
    return `${(x * width).toFixed(1)} ${(routeY(x) * height).toFixed(1)}`;
  });
  return `M${points.join("L")}`;
}

/** Marcas de trimestre para situarse. */
export function routeTicks(scale: RouteScale) {
  const ticks: { date: string; x: number; label: string }[] = [];
  const names = ["ene", "abr", "jul", "oct"];
  for (let i = 0, date = `${scale.start.slice(0, 4)}-01-01`; date < scale.end && i < 40; i++, date = addMonthsStr(date, 3)) {
    if (date < scale.start) continue;
    const month = Number(date.slice(5, 7));
    const label = names[(month - 1) / 3];
    ticks.push({ date, x: scale.at(date), label: month === 1 ? date.slice(0, 4) : label });
  }
  return ticks;
}
