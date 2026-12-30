/** Navegación con recarga completa: descarta la caché en memoria al cambiar de sesión u hogar. */
export function hardNavigate(path: string) {
  window.location.href = new URL(path, window.location.origin).href;
}
