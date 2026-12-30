"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CloudOff, CloudUpload, Ellipsis, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useStored } from "@/hooks/use-stored";
import { useOnline, usePendingCount } from "@/lib/data/provider";
import { cn } from "@/lib/utils";
import { BrandIcon } from "./brand";
import { isActive, NAV, SETTINGS, type NavItem } from "./nav";
import { QuickAdd } from "./quick-add";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useStored<"0" | "1">("rumbo:sidebar", "0");
  const [creating, setCreating] = useState(false);
  const mini = collapsed === "1";

  return (
    <div className="flex min-h-dvh">
      <a href="#contenido" className="sr-only z-50 rounded-lg bg-popover px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Saltar al contenido
      </a>
      <aside
        className={cn(
          "glass sticky top-3 m-3 mr-0 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col rounded-2xl p-2.5 transition-[width] duration-200 md:flex",
          mini ? "w-[3.75rem]" : "w-56",
        )}
      >
        <div className={cn("mb-3 flex h-10 items-center gap-2 px-1.5", mini && "justify-center px-0")}>
          <BrandIcon className="size-7 shrink-0" />
          {mini ? null : <span className="nums font-semibold tracking-tight">Rumbo 2027</span>}
        </div>
        <Button onClick={() => setCreating(true)} className={cn("mb-3", mini && "px-0")} aria-label="Añadir">
          <Plus aria-hidden />
          {mini ? null : "Añadir"}
        </Button>
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-0.5">
          {NAV.map((item) => (
            <SideLink key={item.href} item={item} active={isActive(pathname, item.href)} mini={mini} />
          ))}
          <div className="mt-auto space-y-0.5">
            <ConnectionStatus mini={mini} />
            <SideLink item={SETTINGS} active={isActive(pathname, SETTINGS.href)} mini={mini} />
            <button
              onClick={() => setCollapsed(mini ? "0" : "1")}
              aria-label={mini ? "Desplegar menú" : "Plegar menú"}
              className={cn("flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-accent", mini && "justify-center px-0")}
            >
              {mini ? <PanelLeftOpen className="size-4.5" /> : <PanelLeftClose className="size-4.5" />}
              {mini ? null : "Plegar"}
            </button>
          </div>
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <main
          id="contenido"
          className="mx-auto w-full max-w-6xl px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+8.5rem)] md:px-8 md:pt-8 md:pb-12"
        >
          {children}
        </main>
      </div>

      <MobileBar pathname={pathname} onAdd={() => setCreating(true)} />
      <QuickAdd open={creating} onOpenChange={setCreating} />
    </div>
  );
}

function SideLink({ item, active, mini }: { item: NavItem; active: boolean; mini: boolean }) {
  return (
    <Link
      href={item.href}
      title={mini ? item.label : undefined}
      aria-label={mini ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
        mini && "justify-center px-0",
        active ? "bg-accent font-medium" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
      )}
    >
      <item.icon className={cn("size-4.5 shrink-0", active && item.tint)} aria-hidden />
      {mini ? null : item.label}
    </Link>
  );
}

/** Sólo aparece cuando hay algo que contar: sin red o cambios por enviar. */
function ConnectionStatus({ mini, floating }: { mini?: boolean; floating?: boolean }) {
  const online = useOnline();
  const pending = usePendingCount();
  const visible = !online || pending > 0;
  const Icon = online ? CloudUpload : CloudOff;
  const changes = pending === 1 ? "1 cambio" : `${pending} cambios`;
  const text = online ? `Guardando ${changes}` : pending > 0 ? `Sin conexión, ${changes} por enviar` : "Sin conexión";
  return (
    <div role="status" aria-live="polite">
      <AnimatePresence>
        {visible ? (
          <motion.div
            initial={{ opacity: 0 }}
            // Un guardado normal dura milisegundos: la espera evita el parpadeo.
            animate={{ opacity: 1, transition: { delay: online ? 1.2 : 0 } }}
            exit={{ opacity: 0 }}
            title={text}
            className={cn(
              "flex items-center gap-2 text-warning",
              floating ? "glass mx-auto mb-2 w-fit rounded-full px-3 py-1.5 text-xs font-medium" : "min-h-9 px-2.5 py-1 text-xs",
              mini && "justify-center px-0",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className={cn("nums", mini && "sr-only")}>{text}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function MobileBar({ pathname, onAdd }: { pathname: string; onAdd: () => void }) {
  const [more, setMore] = useState(false);
  const main = NAV.slice(0, 4);
  const rest = [...NAV.slice(4), SETTINGS];
  const inRest = rest.some((i) => isActive(pathname, i.href));
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div className="pointer-events-none flex flex-col items-end px-4 pb-3 [&>*]:pointer-events-auto">
        <div className="w-full">
          <ConnectionStatus floating />
        </div>
        <Button size="icon" onClick={onAdd} aria-label="Añadir" className="size-14 rounded-2xl shadow-lg pointer-coarse:size-14">
          <Plus className="size-6" />
        </Button>
      </div>
      <nav
        aria-label="Principal"
        className="glass grid grid-cols-5 rounded-t-3xl border-x-0 border-b-0 bg-popover! px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.5rem)]"
      >
        {main.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("flex h-13 flex-col items-center justify-center gap-1 text-[0.6875rem]", active ? "font-medium" : "text-muted-foreground")}>
              <item.icon className={cn("size-5.5", active && item.tint)} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              {item.label}
            </Link>
          );
        })}
        <button onClick={() => setMore(true)} aria-expanded={more} className={cn("flex h-13 flex-col items-center justify-center gap-1 text-[0.6875rem]", inRest ? "font-medium" : "text-muted-foreground")}>
          <Ellipsis className="size-5.5" aria-hidden />
          Más
        </button>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Más</SheetTitle>
            <SheetDescription className="sr-only">Resto de secciones</SheetDescription>
          </SheetHeader>
          <nav aria-label="Más secciones" className="px-2 pb-2">
            {rest.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setMore(false)} className="flex h-13 items-center gap-3 rounded-xl px-3 active:bg-accent">
                <item.icon className={cn("size-5", item.tint)} aria-hidden />
                {item.label}
              </Link>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
