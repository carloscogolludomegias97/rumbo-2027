/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkFirst, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const VIEWS = "rumbo-vistas-v1";

const cacheable = (r: Response) => r.ok && !r.redirected && (r.headers.get("content-type") ?? "").includes("text/html");

const serwist = new Serwist({
  precacheEntries: [...(self.__SW_MANIFEST ?? []), { url: "/sin-conexion", revision: process.env.BUILD_ID ?? null }],
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      // Vistas: red primero; si tarda o no hay, la copia. No contienen datos personales.
      matcher: ({ request, url, sameOrigin }) =>
        sameOrigin && request.mode === "navigate" && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/auth/"),
      handler: new NetworkFirst({
        cacheName: VIEWS,
        networkTimeoutSeconds: 4,
        matchOptions: { ignoreSearch: true, ignoreVary: true },
        plugins: [
          // Nunca guardar /login bajo la URL de otra vista.
          { cacheWillUpdate: async ({ response }) => (cacheable(response) ? response : null) },
          new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 60 * 86_400 }),
        ],
      }),
    },
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && /^\/(icons|_next\/static)\//.test(url.pathname),
      handler: new CacheFirst({ cacheName: "rumbo-estaticos", plugins: [new ExpirationPlugin({ maxEntries: 200 })] }),
    },
  ],
  fallbacks: { entries: [{ url: "/sin-conexion", matcher: ({ request }) => request.mode === "navigate" }] },
});
serwist.addEventListeners();

self.addEventListener("message", (event) => {
  const data = event.data as { type?: string; paths?: string[] } | null;
  if (data?.type !== "CACHE_VIEWS" || !Array.isArray(data.paths)) return;
  const paths = data.paths;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VIEWS);
      for (const path of paths) {
        try {
          const response = await fetch(path, { credentials: "same-origin", headers: { accept: "text/html" } });
          if (cacheable(response)) await cache.put(path, response);
        } catch {
          return;
        }
      }
    })(),
  );
});

self.addEventListener("push", (event) => {
  let payload: { title: string; body?: string; url?: string; tag?: string };
  try {
    payload = event.data?.json();
  } catch {
    payload = { title: "Rumbo 2027", body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(payload?.title ?? "Rumbo 2027", {
      body: payload?.body,
      tag: payload?.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      lang: "es-ES",
      data: { url: payload?.url ?? "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data as { url?: string })?.url ?? "/", self.location.origin);
  // Sólo destinos de la propia app.
  const target = url.origin === self.location.origin ? url.href : self.location.origin;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows[0];
      if (open) {
        await open.focus();
        if ("navigate" in open) await open.navigate(target).catch(() => undefined);
      } else await self.clients.openWindow(target);
    })(),
  );
});
