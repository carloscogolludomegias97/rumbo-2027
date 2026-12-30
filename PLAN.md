# PLAN · Rumbo 2027

PWA para organizar 2027 en pareja: tareas, calendario, finanzas, compra de casa (finales de 2027) y boda (2028).

## Arquitectura

```
Navegador ── páginas estáticas (sin datos) ── Service Worker (caché de vistas y assets)
   │
   ├─ useTable(tabla) ── TanStack Query ⇄ IndexedDB (caché) ── Supabase (RLS + Realtime)
   │        └─ mutaciones optimistas → si no hay red → outbox en IndexedDB → se reenvía al volver
   └─ Server Actions / Route Handlers: auth, integraciones, push, cron, feed .ics
```

Decisiones:

- **Las páginas no llevan datos en el HTML.** Se piden desde el cliente con la sesión del usuario y RLS como única
  frontera de seguridad. Así las vistas son cacheables sin filtrar datos y Vercel sirve casi todo como estático.
- **IDs generados en el cliente** (`crypto.randomUUID`) y `upsert`: reenviar una mutación no duplica nada.
- **Un hogar por persona.** Al registrarse se crea uno propio; al aceptar una invitación, sus datos se mueven al de la pareja.
- **`visibility`: `personal` | `shared`** en toda fila de negocio. Solo quien crea una fila puede hacerla personal.
- **Calendarios**: el maestro de una serie guarda `rrule` + `exdates`; las excepciones son eventos sueltos. Se expande al pintar.
- **Credenciales externas** cifradas con AES-256-GCM en `calendar_credentials`, sin políticas RLS (solo `service_role`).
- **Cron**: Vercel Hobby permite una ejecución diaria. Para mayor frecuencia, `pg_cron` de Supabase llama al mismo endpoint.
- **Zona horaria única**: `Europe/Madrid`.

## Carpetas y propiedad

| Ruta | Contenido |
|---|---|
| `supabase/migrations/` | Esquema, RLS, funciones |
| `src/lib/supabase/` | Clientes y tipos generados |
| `src/lib/data/` | `useTable`, outbox, sesión |
| `src/lib/format.ts`, `src/lib/dates.ts` | Formato es-ES y fechas |
| `src/lib/schemas/` | Zod por módulo |
| `src/lib/templates/` | Plantillas de checklist, CCAA |
| `src/lib/calc/` | Hipoteca, obra nueva, finanzas (puro, con tests) |
| `src/lib/sync/` | Google, CalDAV, motor de sincronización |
| `src/components/ui/` | shadcn/ui |
| `src/components/shared/` | Piezas comunes (PageHeader, EmptyState, FormDrawer…) |
| `src/features/<módulo>/` | Componentes de cada módulo |
| `src/app/(app)/…` | Rutas autenticadas |

## Sistema de diseño

- Tipografía: **Instrument Sans** (tiene cifras tabulares). Clase `nums` en toda cifra de dinero, porcentaje o fecha.
- Color con significado: `general` cobalto, `casa` ladrillo, `boda` eucalipto. `bg-casa`/`text-casa-ink` (la variante `-ink` es para texto).
- Superficies `glass` sobre un fondo con los tres tonos desenfocados. No anidar cristal dentro de cristal.
- Gráficas: `chart-1..8` en orden fijo; el color sigue a la entidad. Un solo eje. Texto siempre en tinta, no en color de serie.
- Elemento firma: **la línea de rumbo**, el recorrido de enero de 2027 a la boda con sus hitos y pagos.
- Sin mayúsculas forzadas, sin rótulos encima de los títulos, sin puntos medios como separador, sin flechas en botones.
- Textos: español claro, frases con mayúscula inicial solo, botones con verbo concreto («Añadir gasto», no «Enviar»).
- Objetivos táctiles de 44 px en móvil, foco visible, `prefers-reduced-motion` respetado.

## Reparto

- **Opus**: arquitectura, SQL/RLS, capa de datos offline, sincronización, push, motor hipotecario, revisión.
- **Sonnet**: componentes UI y módulos (tareas y calendario, finanzas, casa, boda).
- **Haiku**: Zod, formato, plantillas, semillas, iconos, tests sencillos y commits.

## Fases

- [x] **0** Git, auditoría de skills, Next.js + Tailwind + shadcn/ui
- [x] **1** Esquema, RLS, clientes Supabase, auth y vinculación
- [x] **2** Sistema de diseño, navegación y dashboard
- [x] **3** Tareas, calendario y sincronización Google / CalDAV
- [x] **4** Finanzas e importador
- [x] **5** Casa
- [x] **6** Boda
- [x] **7** PWA, push, verificación y merge a `preproduction`
