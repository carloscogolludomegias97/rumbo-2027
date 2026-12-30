"use client";

import * as React from "react";
import { Progress as ProgressPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

function Progress({
  className,
  indicatorClassName,
  value,
  max = 100,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & { indicatorClassName?: string }) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  // Radix solo admite valores entre 0 y max; un presupuesto superado se pinta lleno.
  const safeValue =
    typeof value === "number" && Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax) : null;
  const percent = safeValue === null ? 0 : (safeValue / safeMax) * 100;

  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={safeValue}
      max={safeMax}
      getValueLabel={(current, total) => `${Math.round((current / total) * 100)} %`}
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-secondary", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn("h-full w-full flex-1 rounded-full bg-primary transition-transform duration-500", indicatorClassName)}
        style={{ transform: `translateX(-${100 - percent}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };
