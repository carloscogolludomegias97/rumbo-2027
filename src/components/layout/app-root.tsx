"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { LoadError } from "@/components/shared/page";
import { DataProvider, LiveSync } from "@/lib/data/provider";
import { SessionProvider } from "@/lib/data/session";
import { clearLocalData, kvGet, kvSet } from "@/lib/data/store";
import { getBrowserClient } from "@/lib/supabase/client";
import { AppShell } from "./app-shell";
import { BrandMark } from "./brand";
import { PwaSetup } from "./pwa-setup";

/** Evita enseñar la copia local de otra persona que usó este navegador. */
async function ensureOwner() {
  const { data } = await getBrowserClient().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return;
  const owner = await kvGet<string>("owner");
  if (owner !== uid) {
    if (owner) await clearLocalData();
    await kvSet("owner", uid);
  }
}

export function AppRoot({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    // Sin IndexedDB (navegación privada antigua) la app sigue, sin modo offline.
    void ensureOwner().catch(() => undefined).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  if (!ready) return <Splash />;
  return (
    <DataProvider>
      <SessionProvider fallback={(error) => (error ? <LoadError onRetry={() => window.location.reload()} /> : <Splash />)}>
        <LiveSync />
        <PwaSetup />
        <Suspense>
          <AppShell>{children}</AppShell>
        </Suspense>
      </SessionProvider>
    </DataProvider>
  );
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Cargando">
      <BrandMark className="h-8 w-44 animate-pulse" />
    </div>
  );
}
