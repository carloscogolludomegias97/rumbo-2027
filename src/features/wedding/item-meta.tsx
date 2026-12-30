import { CircleCheck, CircleDashed, CircleSlash, FileText, MessageCircle, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { WEDDING_STATUS_LABELS, type WeddingStatus } from "@/lib/labels";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<WeddingStatus, { icon: LucideIcon; className: string }> = {
  idea: { icon: CircleDashed, className: "text-muted-foreground" },
  contacted: { icon: MessageCircle, className: "text-muted-foreground" },
  quoted: { icon: FileText, className: "text-foreground" },
  booked: { icon: CircleCheck, className: "text-success" },
  discarded: { icon: CircleSlash, className: "text-muted-foreground" },
};

export function ItemStatus({ status }: { status: string }) {
  const key = status as WeddingStatus;
  const { icon: Icon, className } = STATUS_STYLE[key];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs whitespace-nowrap", className)}>
      <Icon className="size-3.5" aria-hidden />
      {WEDDING_STATUS_LABELS[key]}
    </span>
  );
}

/** Contratado frente a presupuestado, dicho con palabras. */
export function Difference({ budgeted, contracted }: { budgeted: number; contracted: number }) {
  if (contracted <= 0) return null;
  const diff = Math.round((contracted - budgeted) * 100) / 100;
  if (diff === 0) return <span className="block text-xs text-muted-foreground">Según lo previsto</span>;
  const Icon = diff > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={cn("nums flex items-center gap-1 text-xs", diff > 0 ? "text-destructive" : "text-success")}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {formatMoney(Math.abs(diff))} {diff > 0 ? "más" : "menos"} de lo previsto
    </span>
  );
}
