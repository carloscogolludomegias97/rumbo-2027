import { chartColor } from "@/components/shared/chart";
import { bonusImpact, evaluateMortgage, type Bonus, type MortgageInput, type MortgageResult } from "@/lib/calc/mortgage";
import { bonusSchema } from "@/lib/schemas/house";
import type { Tables } from "@/lib/supabase/database.types";

export type Offer = Tables<"mortgage_offers">;

export interface Evaluated {
  offer: Offer;
  color: string;
  /** Con los cambios de la simulación (sin guardar). */
  bonuses: Bonus[];
  input: MortgageInput;
  result: MortgageResult;
  monthlySaving: number;
  netSaving: number;
}

export function parseBonuses(json: unknown): Bonus[] {
  const parsed = bonusSchema.array().safeParse(json);
  return parsed.success ? parsed.data : [];
}

/** `delta` sube o baja el Euríbor; `toggles` activa o quita productos por índice. */
export function evaluateOffer(offer: Offer, index: number, delta: number, toggles: Record<number, boolean>): Evaluated {
  const input: MortgageInput = {
    type: offer.type,
    principal: offer.principal,
    term_years: offer.term_years,
    fixed_rate: offer.fixed_rate,
    fixed_years: offer.fixed_years,
    spread: offer.spread,
    euribor: offer.type === "fixed" ? offer.euribor : offer.euribor + delta,
    opening_fee_pct: offer.opening_fee_pct,
    upfront_costs: offer.upfront_costs,
  };
  const bonuses = parseBonuses(offer.bonuses).map((b, i) => ({ ...b, enabled: toggles[i] ?? b.enabled }));
  const { monthlySaving, netSaving } = bonusImpact(input, bonuses);
  return {
    offer,
    color: chartColor(index + 1),
    bonuses,
    input,
    result: evaluateMortgage(input, bonuses),
    monthlySaving,
    netSaving,
  };
}
