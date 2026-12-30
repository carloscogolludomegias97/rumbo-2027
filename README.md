# Rumbo 2027

PWA para organizar 2027 en pareja: tareas y calendario, finanzas, compra de casa y boda. Cada persona tiene su cuenta;
al vincularlas se comparte lo marcado como «Compartido» y lo «Personal» sigue siendo solo de quien lo crea.

Next.js 16, TypeScript, Tailwind 4, componentes shadcn/ui, Supabase y Serwist. Las decisiones de diseño están en
[PLAN.md](PLAN.md).

## Puesta en marcha

Necesitas Node 22 o posterior, una cuenta de Supabase y una de Vercel (los planes gratuitos bastan).

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com), en una región europea.
2. Desde la carpeta del proyecto, aplica el esquema:

   ```bash
   npm install
   ```
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref TU_REF
   ```
   ```bash
   npx supabase db push
   ```

   Crea tablas, reglas de acceso (RLS), funciones, tiempo real y el almacén privado de justificantes.
3. En **Project Settings → API Keys** copia la URL, la clave *publishable* y la clave *secret*.
4. En **Authentication → URL Configuration**:
   - *Site URL*: la dirección definitiva (`https://tu-app.vercel.app`).
   - *Redirect URLs*: `https://tu-app.vercel.app/auth/confirm**` y `http://localhost:3000/auth/confirm**`.
5. El correo incluido en Supabase envía muy pocos mensajes por hora. Para dos personas suele bastar; si los correos no
   llegan, configura un SMTP propio.
6. **Cuando os hayáis registrado los dos**, desactiva *Allow new users to sign up* en **Authentication → Sign In / Providers**.

### 2. Variables de entorno

```bash
cp .env.example .env.local
```

Cada variable está explicada en el archivo. Para generar las claves:

```bash
openssl rand -base64 32
```
```bash
openssl rand -hex 32
```
```bash
npm run vapid
```

La primera es `ENCRYPTION_KEY`, la segunda `CRON_SECRET` y la tercera da el par VAPID. Guarda `ENCRYPTION_KEY` en un
gestor de contraseñas: sin ella no se pueden leer las credenciales de calendario guardadas.

### 3. Google Calendar

1. En [Google Cloud Console](https://console.cloud.google.com) crea un proyecto y activa **Google Calendar API**.
2. En **Google Auth Platform** configura la pantalla de consentimiento, con público *Externo*.
3. En **Data Access** añade los permisos `openid`, `email`, `.../auth/calendar.events` y
   `.../auth/calendar.calendarlist.readonly`.
4. En **Audience** pulsa **Publish app**. En modo *Testing* Google caduca el acceso a los 7 días y habría que reconectar
   cada semana. No hace falta pasar la verificación para uso propio: al conectar saldrá «Google no ha verificado esta
   aplicación»; entra en *Configuración avanzada* y continúa.
5. En **Clients** crea un cliente *Aplicación web* con estas URI de redirección:
   - `https://tu-app.vercel.app/api/integrations/google/callback`
   - `http://localhost:3000/api/integrations/google/callback`
6. Copia el ID y el secreto a `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
7. En la app: **Ajustes → Calendarios → Google Calendar**.

### 4. Apple Calendar

No hay nada que configurar en el servidor. Cada persona:

1. Entra en [account.apple.com](https://account.apple.com) → **Inicio de sesión y seguridad → Contraseñas de apps** y crea
   una. Requiere la autenticación de doble factor.
2. En la app: **Ajustes → Calendarios → Apple Calendar**, con su correo de Apple y esa contraseña, nunca la principal.

Se guarda cifrada (AES-256-GCM) y se puede revocar desde la web de Apple.

Alternativa de solo lectura: **Ajustes → Enlace de suscripción (.ics)**.

### 5. Vercel

1. Sube el repositorio a GitHub e impórtalo en Vercel. Usa `main` como rama de producción; `preproduction` tendrá
   su propia vista previa.
2. Añade las variables de `.env.example`, con `NEXT_PUBLIC_APP_URL` apuntando a la dirección definitiva.
   Las `NEXT_PUBLIC_*` se incrustan al compilar: si las cambias, vuelve a desplegar.
3. Despliega. `vercel.json` ya programa `/api/cron` a diario, y Vercel envía `CRON_SECRET` por su cuenta.

Si en la vista previa usas las mismas claves de Supabase, tocarás los datos reales. Para separarlas, crea otro proyecto.

### 6. Instalarla en el móvil

- **iPhone**: abre la dirección en Safari → Compartir → *Añadir a pantalla de inicio*. Los avisos solo funcionan desde
  la app instalada (iOS 16.4 o posterior).
- **Android**: Chrome → menú → *Instalar aplicación*.

Después, **Ajustes → Avisos** para activarlos y **Ajustes → Vincula a tu pareja** para crear el código.

## Sincronizar más a menudo (opcional)

El plan gratuito de Vercel solo permite una ejecución diaria. Los calendarios también se pueden sincronizar a mano. Para
hacerlo cada 15 minutos, ejecuta esto en el **SQL Editor** de Supabase. El endpoint se puede repetir sin duplicar nada.

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('EL_VALOR_DE_CRON_SECRET', 'cron_secret');

select cron.schedule('rumbo', '*/15 * * * *', $$
  select net.http_get(
    url := 'https://tu-app.vercel.app/api/cron',
    headers := jsonb_build_object('Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    timeout_milliseconds := 60000
  );
$$);
```

Para pararlo: `select cron.unschedule('rumbo');`

## Desarrollo

Con Docker en marcha, `npx supabase start` levanta una base local e imprime las claves para `.env.local`.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (sin service worker) |
| `npm run build && npm start` | Versión de producción, con modo sin conexión |
| `npm run typecheck`, `npm run lint` | Comprobaciones estáticas |
| `npm test` | Pruebas unitarias |
| `npm run test:db` | Permisos y sincronización contra Supabase local y un servidor CalDAV |
| `npm run db:types` | Regenera los tipos de la base de datos |
| `node --env-file=.env.local scripts/seed.mjs` | Datos de ejemplo, solo en local (`ana@example.com` y `luis@example.com`, contraseña `rumbo2027`) |

`test:db` necesita [Radicale](https://radicale.org) en el puerto 5232 y `CALDAV_SERVER_URL=http://127.0.0.1:5232`.

Ramas: se trabaja en `development`, se valida en `preproduction` y se publica desde `main`.

## Seguridad

- La clave *secret* de Supabase, la privada VAPID y los tokens de calendario solo existen en el servidor.
- Las credenciales de Google y Apple se cifran antes de guardarse, en una tabla que el navegador no puede leer.
- El acceso a cada fila lo decide la base de datos (RLS). `npm run test:db` lo comprueba con dos parejas.
- Al cerrar sesión se borra la copia local del dispositivo.

## Limitaciones conocidas

- **`xlsx` 0.18.5** tiene dos avisos de seguridad sin arreglo en npm. El archivo se lee en tu navegador y no se sube,
  pero abre solo extractos descargados de tu banco. SheetJS publica la versión corregida en su propia web:

  ```bash
  npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
  ```
- Los tipos de IVA y AJD por comunidad son orientativos y se pueden editar. Confírmalos con la gestoría o la notaría.
- Al editar un evento repetido cambia toda la serie. Para cambiar un solo día, hazlo en Google o Apple.
