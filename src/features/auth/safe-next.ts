/** Sólo rutas internas: evita redirecciones abiertas (//otro.com, /\otro.com). */
export function safeNext(next: string | null | undefined) {
  return next && /^\/(?![/\\])/.test(next) ? next : "/";
}
