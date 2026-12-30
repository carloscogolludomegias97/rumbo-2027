/** Qué diálogo de proveedores y pagos está abierto. */
export type Modal =
  | { type: "item-new"; category?: string }
  | { type: "item-edit"; id: string }
  | { type: "detail"; id: string }
  | { type: "payment"; itemId?: string; paymentId?: string }
  | { type: "plan"; itemId: string }
  | { type: "discard"; ids: string[]; keep: string }
  | null;
