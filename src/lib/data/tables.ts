import type { Tables, TablesInsert, TablesUpdate } from "@/lib/supabase/database.types";

/** Tablas que la app lee y escribe desde el cliente (con caché, tiempo real y cola offline). */
export const SYNCED_TABLES = [
  "tasks",
  "events",
  "transactions",
  "recurring",
  "budgets",
  "settlements",
  "assets",
  "categories",
  "house_projects",
  "house_contributions",
  "house_payments",
  "mortgage_offers",
  "snags",
  "weddings",
  "wedding_items",
  "wedding_payments",
] as const;

export type SyncedTable = (typeof SYNCED_TABLES)[number];
export type Row<T extends SyncedTable> = Tables<T>;
export type NewRow<T extends SyncedTable> = Omit<
  TablesInsert<T>,
  "household_id" | "created_by" | "created_at" | "updated_at"
>;
export type RowPatch<T extends SyncedTable> = Omit<
  TablesUpdate<T>,
  "id" | "household_id" | "created_by" | "created_at" | "updated_at"
>;

/** Sin columna created_by: pertenecen al hogar entero. */
export const HOUSEHOLD_TABLES: ReadonlySet<SyncedTable> = new Set(["categories", "house_projects", "weddings"]);

/** Mismos valores por defecto que el SQL, para que la fila optimista esté completa sin red. */
export const ROW_DEFAULTS: { [T in SyncedTable]: Partial<Row<T>> } = {
  tasks: {
    visibility: "personal", notes: null, project: "general", status: "todo", priority: "medium", assignee_id: null,
    due_date: null, due_time: null, remind_days: null, tags: [], phase: null, position: 0, completed_at: null,
  },
  events: {
    visibility: "personal", description: null, location: null, project: "general", priority: "medium",
    assignee_id: null, tags: [], all_day: false, rrule: null, exdates: [], origin_account_id: null,
  },
  transactions: {
    visibility: "personal", kind: "expense", notes: null, category_id: null, paid_by: null, split: null,
    source: "manual", import_hash: null, recurring_id: null,
  },
  recurring: {
    visibility: "personal", kind: "expense", category_id: null, paid_by: null, frequency: "monthly", end_date: null,
    is_subscription: false, auto_create: true, active: true,
  },
  budgets: { visibility: "shared" },
  settlements: { visibility: "shared", note: null },
  assets: { visibility: "personal", kind: "account", balance: 0 },
  categories: { kind: "expense", icon: "tag", color_slot: 1, keywords: [] },
  house_projects: {},
  house_contributions: { visibility: "shared", contributed_by: null, note: null },
  house_payments: { visibility: "shared", paid_date: null, receipt_path: null, notes: null },
  mortgage_offers: {
    visibility: "shared", type: "fixed", fixed_rate: 0, fixed_years: 0, spread: 0, euribor: 2.2, bonuses: [],
    opening_fee_pct: 0, upfront_costs: 0, is_favorite: false, notes: null,
  },
  snags: { visibility: "shared", room: "General", severity: "medium", status: "open", photo_path: null },
  weddings: {},
  wedding_items: {
    visibility: "shared", vendor: null, contact_email: null, contact_phone: null, website: null, status: "idea",
    budgeted: 0, contracted: 0, notes: null,
  },
  wedding_payments: { visibility: "shared", paid_date: null, remind_days: 7 },
};
