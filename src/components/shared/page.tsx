import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Cabecera de página. `actions` va a la derecha. */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-7">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">{title}</h1>
        {description ? <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function EmptyState({
  icon: Icon, title, description, action, className,
}: { icon: LucideIcon; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <Icon className="mb-3 size-7 text-muted-foreground" strokeWidth={1.5} aria-hidden />
      <p className="font-medium">{title}</p>
      {description ? <p className="mt-1 max-w-[42ch] text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} role="status" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-xl" style={{ opacity: 1 - i * 0.18 }} />
      ))}
    </div>
  );
}

/** Aviso de fallo de carga (cuando no hay copia local que enseñar). */
export function LoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="py-10 text-center text-sm">
      <p className="font-medium">No se han podido cargar los datos</p>
      <p className="mt-1 text-muted-foreground">Comprueba la conexión y vuelve a intentarlo.</p>
      {onRetry ? (
        <button onClick={onRetry} className="mt-3 text-primary underline-offset-4 hover:underline">
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
