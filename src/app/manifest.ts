import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Rumbo 2027",
    short_name: "Rumbo",
    description: "Tareas, calendario y finanzas en pareja, rumbo a la casa y a la boda.",
    lang: "es-ES",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#e9edf3",
    theme_color: "#e9edf3",
    categories: ["productivity", "finance", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Nueva tarea", url: "/?crear=tarea" },
      { name: "Nuevo gasto", url: "/?crear=gasto" },
      { name: "Calendario", url: "/calendario" },
    ],
  };
}
