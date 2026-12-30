import { CalendarDays, CircleCheck, Gem, House, KeyRound, Settings, WalletMinimal, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Color del icono activo. */
  tint: string;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Inicio", icon: House, tint: "text-general-ink" },
  { href: "/tareas", label: "Tareas", icon: CircleCheck, tint: "text-general-ink" },
  { href: "/calendario", label: "Calendario", icon: CalendarDays, tint: "text-general-ink" },
  { href: "/finanzas", label: "Finanzas", icon: WalletMinimal, tint: "text-general-ink" },
  { href: "/casa", label: "Casa", icon: KeyRound, tint: "text-casa-ink" },
  { href: "/boda", label: "Boda", icon: Gem, tint: "text-boda-ink" },
];
export const SETTINGS: NavItem = { href: "/ajustes", label: "Ajustes", icon: Settings, tint: "text-general-ink" };

export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
