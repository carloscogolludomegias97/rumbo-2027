"use client";

import { Bell, Check } from "lucide-react";
import { motion } from "framer-motion";
import { Money } from "@/components/shared/display";
import { formatDate, relativeDay } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { isAlive, paidPercent, type PaymentLike } from "./totals";

export function PaymentRow({
  payment, item, payments, today, onToggle, onOpen,
}: {
  payment: Tables<"wedding_payments">;
  item: Tables<"wedding_items">;
  payments: PaymentLike[];
  today: string;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const paid = Boolean(payment.paid_date);
  const overdue = !paid && payment.due_date < today;
  return (
    <motion.li layout="position" exit={{ opacity: 0, height: 0 }} className="flex items-start gap-1 overflow-hidden px-2 py-1.5 sm:px-3">
      <button
        type="button"
        aria-pressed={paid}
        aria-label={paid ? `Desmarcar ${payment.concept} como pagado` : `Marcar ${payment.concept} como pagado`}
        onClick={onToggle}
        className="flex size-9 shrink-0 items-center justify-center pointer-coarse:size-11"
      >
        <span className={cn("flex size-5 items-center justify-center rounded-full border", paid ? "border-success bg-success text-background" : "border-input")}>
          {paid ? <Check className="size-3.5" aria-hidden /> : null}
        </span>
      </button>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-start justify-between gap-3 py-1.5 text-left">
        <span className="min-w-0">
          <span className="block font-medium break-words">{payment.concept}</span>
          <span className="block text-xs break-words text-muted-foreground">
            {item.vendor ? `${item.name}, ${item.vendor}` : item.name}
            {isAlive(item) ? "" : " (descartado)"}
          </span>
          <span className={cn("nums block text-xs", overdue ? "text-destructive" : "text-muted-foreground")}>
            {payment.paid_date
              ? `Pagado el ${formatDate(payment.paid_date)}`
              : `${formatDate(payment.due_date)}, ${relativeDay(payment.due_date, today).toLowerCase()}`}
          </span>
          {paid ? null : (
            <span className="nums flex items-center gap-1 text-xs text-muted-foreground">
              <Bell className="size-3" aria-hidden />
              {payment.remind_days === 0 ? "Aviso el mismo día" : payment.remind_days === 1 ? "Aviso 1 día antes" : `Aviso ${payment.remind_days} días antes`}
            </span>
          )}
        </span>
        <span className="shrink-0 text-right">
          <Money value={payment.amount} className="block font-semibold" />
          <span className="nums block text-xs text-muted-foreground">{formatPercent(paidPercent(item, payments), 0)} pagado</span>
        </span>
      </button>
    </motion.li>
  );
}
