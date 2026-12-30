import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMonth } from "@/lib/dates";
import { addMonth, capitalize } from "./helpers";

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => onChange(addMonth(month, -1))}>
        <ChevronLeft aria-hidden />
      </Button>
      <span className="nums min-w-40 text-center text-sm font-medium" aria-live="polite">
        {capitalize(formatMonth(month))}
      </span>
      <Button variant="ghost" size="icon" aria-label="Mes siguiente" onClick={() => onChange(addMonth(month, 1))}>
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}
