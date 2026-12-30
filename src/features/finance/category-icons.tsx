import {
  Briefcase, Car, CircleEllipsis, Clapperboard, Coins, Gem, Gift, GraduationCap, HeartPulse, Home, KeyRound,
  PawPrint, Plane, ShoppingBag, ShoppingCart, Tag, Utensils, Zap, type LucideIcon,
} from "lucide-react";
import { chartColor } from "@/components/shared/chart";
import type { Tables } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

export const CATEGORY_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  home: { icon: Home, label: "Casa" },
  "shopping-cart": { icon: ShoppingCart, label: "Carrito" },
  utensils: { icon: Utensils, label: "Cubiertos" },
  car: { icon: Car, label: "Coche" },
  zap: { icon: Zap, label: "Energía" },
  clapperboard: { icon: Clapperboard, label: "Ocio" },
  "shopping-bag": { icon: ShoppingBag, label: "Bolsa" },
  "heart-pulse": { icon: HeartPulse, label: "Salud" },
  plane: { icon: Plane, label: "Avión" },
  "key-round": { icon: KeyRound, label: "Llave" },
  gem: { icon: Gem, label: "Anillo" },
  gift: { icon: Gift, label: "Regalo" },
  "paw-print": { icon: PawPrint, label: "Mascota" },
  "graduation-cap": { icon: GraduationCap, label: "Formación" },
  briefcase: { icon: Briefcase, label: "Trabajo" },
  coins: { icon: Coins, label: "Monedas" },
  tag: { icon: Tag, label: "Etiqueta" },
  "circle-ellipsis": { icon: CircleEllipsis, label: "Otros" },
};

export function CategoryIcon({
  category, className,
}: { category?: Pick<Tables<"categories">, "icon" | "color_slot">; className?: string }) {
  const Icon = CATEGORY_ICONS[category?.icon ?? "tag"]?.icon ?? Tag;
  return (
    <Icon
      className={cn("size-4 shrink-0", className)}
      style={{ color: category ? chartColor(category.color_slot) : "var(--muted-foreground)" }}
      aria-hidden
    />
  );
}
