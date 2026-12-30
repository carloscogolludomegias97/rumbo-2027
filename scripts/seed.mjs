// Datos de demostración para Supabase LOCAL (solo 127.0.0.1 o localhost).
// Uso: node --env-file=.env.local scripts/seed.mjs
//
// Crea dos cuentas (ana@example.com y luis@example.com), las vincula como pareja
// con create_invite / accept_invite y rellena los módulos como cada persona, de
// modo que RLS y los valores por defecto de la base de datos se ejercitan de verdad.
// Es repetible: borra antes las cuentas de demostración y los hogares sin miembros.

import { createClient } from "@supabase/supabase-js";

const PASSWORD = "rumbo2027";
const USERS = {
  ana: { email: "ana@example.com", name: "Ana", income: 2400 },
  luis: { email: "luis@example.com", name: "Luis", income: 1900 },
};
const OWNER_KEYS = ["ana", "luis"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;

// ───────────────────────── Fechas (zona Europe/Madrid, sin depender de la máquina) ─────────────────────────
const TZ = "Europe/Madrid";
const DAY_MS = 86_400_000;
const pad = (n, len = 2) => String(n).padStart(len, "0");
const tzFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

function wallClock(ms) {
  const out = {};
  for (const part of tzFormat.formatToParts(new Date(ms))) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out;
}

function offsetAt(ms) {
  const w = wallClock(ms);
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - Math.floor(ms / 1000) * 1000;
}

/** Hora de pared de Madrid → instante. */
function zonedToUtc(dateStr, time) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const first = wall - offsetAt(wall);
  const second = wall - offsetAt(first);
  return new Date(offsetAt(first) === offsetAt(second) ? first : second);
}

const TODAY = (() => {
  const w = wallClock(Date.now());
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
})();

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** "YYYY-MM" desplazado n meses. */
function monthAdd(monthKey, n) {
  const [y, m] = monthKey.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
}

const dayInMonth = (monthKey, day) => `${monthKey}-${pad(day)}`;
const CURRENT_MONTH = TODAY.slice(0, 7);
const NEXT_MONTH = monthAdd(CURRENT_MONTH, 1);
const HISTORY_MONTHS = [-5, -4, -3, -2, -1, 0].map((n) => monthAdd(CURRENT_MONTH, n));

// ───────────────────────── Utilidades ─────────────────────────
function fail(message) {
  throw new Error(message);
}

function clientFor() {
  return createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function signIn(email) {
  const client = clientFor();
  const { data, error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) fail(`No se pudo iniciar sesión como ${email}: ${error.message}`);
  return { client, userId: data.user.id };
}

async function insertRows(client, table, rows) {
  if (rows.length === 0) return [];
  const { data, error } = await client.from(table).insert(rows).select();
  if (error) fail(`Error en ${table}: ${error.message}`);
  return data;
}

async function updateOne(client, table, values, match) {
  const { data, error } = await client.from(table).update(values).match(match).select();
  if (error) fail(`Error al actualizar ${table}: ${error.message}`);
  if (data.length !== 1) fail(`No se actualizó exactamente una fila en ${table} (${data.length})`);
  return data[0];
}

// ───────────────────────── Limpieza previa ─────────────────────────
async function resetDemo(admin) {
  const { data: listed, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) fail(`No se pudieron listar los usuarios: ${listError.message}`);
  const demoEmails = Object.values(USERS).map((u) => u.email);
  for (const user of listed.users.filter((u) => demoEmails.includes(u.email))) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) fail(`No se pudo borrar ${user.email}: ${error.message}`);
  }

  // Al borrar cuentas, sus hogares pueden quedarse sin miembros.
  const { data: households, error: hError } = await admin.from("households").select("id");
  if (hError) fail(`Error en households: ${hError.message}`);
  const { data: members, error: mError } = await admin.from("household_members").select("household_id");
  if (mError) fail(`Error en household_members: ${mError.message}`);
  const occupied = new Set(members.map((m) => m.household_id));
  for (const h of households.filter((h) => !occupied.has(h.id))) {
    const { error } = await admin.from("households").delete().eq("id", h.id);
    if (error) fail(`Error al borrar un hogar vacío: ${error.message}`);
  }
}

// ───────────────────────── Datos ─────────────────────────
const TASKS = [
  { t: "Renovar el seguro del coche", p: "general", s: "todo", pr: "high", a: "ana", d: -3, v: "personal" },
  { t: "Llamar a la aseguradora del hogar por la subida", p: "general", s: "todo", pr: "medium", a: "luis", d: -1, v: "shared" },
  { t: "Preparar la declaración de la renta conjunta", p: "general", s: "doing", pr: "urgent", a: "ana", d: 25, v: "shared" },
  { t: "Revisar el presupuesto de noviembre", p: "general", s: "done", pr: "medium", a: "ana", d: -2, v: "shared", c: 2 },
  { t: "Cita con el dentista", p: "general", s: "todo", pr: "low", a: "luis", d: 0, tm: "10:30", v: "personal" },
  { t: "Comprar los regalos de Reyes", p: "general", s: "todo", pr: "high", a: null, d: 9, v: "shared" },
  { t: "Cambiar la tarifa de la luz", p: "general", s: "todo", pr: "medium", a: "ana", d: 14, v: "shared" },
  { t: "Organizar el trastero", p: "general", s: "todo", pr: "low", a: null, d: null, v: "personal" },
  { t: "Clase de yoga", p: "general", s: "todo", pr: "low", a: "ana", d: 1, v: "personal" },
  { t: "Pedir nota simple del solar", p: "casa", s: "done", pr: "high", a: "ana", d: -40, ph: "reserva", v: "shared", c: 38 },
  { t: "Revisar la memoria de calidades", p: "casa", s: "doing", pr: "high", a: "luis", d: 7, ph: "obra", v: "shared" },
  { t: "Revisar la FEIN del banco", p: "casa", s: "todo", pr: "urgent", a: "ana", d: 4, ph: "financiacion", v: "shared" },
  { t: "Comparar ofertas hipotecarias", p: "casa", s: "doing", pr: "high", a: "ana", d: 12, ph: "financiacion", v: "shared" },
  { t: "Pagar el segundo plazo de la entrada", p: "casa", s: "todo", pr: "urgent", a: "ana", d: 30, ph: "pagos", v: "shared" },
  { t: "Dar de alta los suministros", p: "casa", s: "todo", pr: "medium", a: null, d: null, ph: "suministros", v: "shared" },
  { t: "Pedir la tasación oficial", p: "casa", s: "todo", pr: "high", a: null, d: 60, ph: "financiacion", v: "shared" },
  { t: "Contratar el seguro de hogar de la nueva casa", p: "casa", s: "todo", pr: "medium", a: "luis", d: 220, ph: "mudanza", v: "shared" },
  { t: "Reservar la finca", p: "boda", s: "done", pr: "urgent", a: "ana", d: -95, ph: "18m", v: "shared", c: 90 },
  { t: "Elegir fotógrafo", p: "boda", s: "doing", pr: "high", a: "luis", d: -5, ph: "12m", v: "shared" },
  { t: "Iniciar el expediente matrimonial", p: "boda", s: "todo", pr: "urgent", a: "ana", d: -1, ph: "12m", v: "shared" },
  { t: "Probar el menú de degustación", p: "boda", s: "todo", pr: "medium", a: null, d: 45, ph: "9m", v: "shared" },
  { t: "Enviar las invitaciones", p: "boda", s: "todo", pr: "high", a: "luis", d: 95, ph: "6m", v: "shared" },
  { t: "Reservar hotel para los invitados", p: "boda", s: "todo", pr: "medium", a: "luis", d: 120, ph: "6m", v: "shared" },
  { t: "Cerrar la lista de mesas", p: "boda", s: "todo", pr: "low", a: null, d: 200, ph: "3m", v: "shared" },
  { t: "Confirmar el número de invitados", p: "boda", s: "todo", pr: "urgent", a: "ana", d: null, ph: "1m", v: "shared" },
];

// Eventos: off = días desde hoy. Las series y los días completos tienen tratamiento propio.
const EVENTS = [
  { t: "Pádel con Javier", owner: "ana", v: "personal", p: "general", seriesStart: "2026-10-06", tm: ["19:00", "20:30"], rrule: "FREQ=WEEKLY;BYDAY=TU", loc: "Club de pádel Las Rozas" },
  { t: "Visita de obra", owner: "ana", v: "shared", p: "casa", off: 2, tm: ["09:30", "11:00"], loc: "Promoción Valdebebas, Madrid" },
  { t: "Dentista de Luis", owner: "luis", v: "personal", p: "general", off: 0, tm: ["10:30", "11:15"] },
  { t: "Cata de menús en la finca", owner: "luis", v: "shared", p: "boda", off: 18, tm: ["13:00", "15:00"], loc: "Finca Los Olivos" },
  { t: "Ensayo de la ceremonia", owner: "ana", v: "shared", p: "boda", off: 21, tm: ["18:00", "19:00"] },
  { t: "Cita en el piso modelo", owner: "ana", v: "shared", p: "casa", off: 10, tm: ["10:00", "11:30"], loc: "Piso modelo, calle del Cañaveral 12" },
  { t: "Comida con los padres de Luis", owner: "luis", v: "shared", p: "general", off: 8, tm: ["14:00", "17:00"] },
  { t: "Cena de cumpleaños de Luis", owner: "ana", v: "shared", p: "general", off: 3, tm: ["21:00", "23:30"], loc: "Restaurante Casa Lola" },
  { t: "Clase de yoga", owner: "ana", v: "personal", p: "general", off: 1, tm: ["19:30", "20:30"] },
  { t: "Revisión del coche", owner: "ana", v: "personal", p: "general", off: -4, tm: ["09:00", "10:00"], loc: "Taller Autoservicio Norte" },
  { t: "Vacaciones en Asturias", owner: "ana", v: "shared", p: "general", off: 30, days: 4, allDay: true },
  { t: "Entrega de la declaración de la renta", owner: "ana", v: "shared", p: "general", off: 160, days: 1, allDay: true },
];

// Recurrentes: frecuencia, día de cargo y fecha ancla. Los ingresos son cargos con kind "income".
const RECURRING = [
  { name: "Alquiler del piso", kind: "expense", amount: 950, cat: "Vivienda", paid: "ana", owner: "ana", vis: "shared", freq: "monthly", day: 1, start: "2026-01-01", sub: false, nextMonth: true },
  { name: "Spotify Duo", kind: "expense", amount: 12.99, cat: "Ocio y suscripciones", paid: "ana", owner: "ana", vis: "shared", freq: "monthly", day: 3, start: "2026-01-03", sub: true },
  { name: "Netflix", kind: "expense", amount: 13.99, cat: "Ocio y suscripciones", paid: "luis", owner: "luis", vis: "shared", freq: "monthly", day: 12, start: "2026-01-12", sub: true },
  { name: "Gimnasio", kind: "expense", amount: 39.9, cat: "Salud", paid: "luis", owner: "luis", vis: "personal", freq: "monthly", day: 1, start: "2026-02-01", sub: true },
  { name: "Fibra y móvil", kind: "expense", amount: 45.9, cat: "Suministros", paid: "ana", owner: "ana", vis: "shared", freq: "monthly", day: 20, start: "2026-01-20", sub: true },
  { name: "Seguro del coche", kind: "expense", amount: 320, cat: "Transporte", paid: "ana", owner: "ana", vis: "personal", freq: "yearly", day: 10, start: "2026-09-10", sub: false },
  { name: "Nómina Ana", kind: "income", amount: 2400, cat: "Nómina", paid: "ana", owner: "ana", vis: "personal", freq: "monthly", day: 27, start: "2026-01-27", sub: false, nextMonth: true },
  { name: "Nómina Luis", kind: "income", amount: 1900, cat: "Nómina", paid: "luis", owner: "luis", vis: "personal", freq: "monthly", day: 27, start: "2026-01-27", sub: false, nextMonth: true },
];

// Gastos variables por mes. Cada plantilla genera una fila por día listado.
const MANUAL = [
  { desc: "Compra del supermercado", cat: "Supermercado", amounts: [62.4, 88.15, 71.9, 95.3, 54.75], days: [5, 14, 21, 28], vis: "shared" },
  { desc: "Carrefour", cat: "Supermercado", amounts: [23.6, 31.1, 18.45], days: [9, 23], vis: "shared" },
  { desc: "Cena en restaurante", cat: "Restaurantes", amounts: [38.5, 45.2, 29.9], days: [8, 22], vis: "personal" },
  { desc: "Gasolina", cat: "Transporte", amounts: [58.3, 61.75], days: [12, 26], vis: "personal" },
  { desc: "Factura de la luz", cat: "Suministros", amounts: [74.2, 88.6, 95.1, 66.4, 81.3, 79.9], days: [15], vis: "shared" },
  { desc: "Farmacia", cat: "Salud", amounts: [18.4], days: [17], vis: "personal" },
  { desc: "Ropa", cat: "Compras", amounts: [64.9, 39.95], days: [19], vis: "personal" },
  { desc: "Compra online", cat: "Compras", amounts: [27.3], days: [24], vis: "personal" },
];

const BUDGETS = [
  { cat: "Supermercado", monthly: 450 },
  { cat: "Restaurantes", monthly: 120 },
  { cat: "Transporte", monthly: 150 },
  { cat: "Ocio y suscripciones", monthly: 80 },
  { cat: "Compras", monthly: 200 },
  { cat: "Salud", monthly: 60 },
];

const ASSETS = [
  { owner: "ana", name: "Cuenta nómina Ana", kind: "account", balance: 3850.2, vis: "personal" },
  { owner: "ana", name: "Fondo de emergencia", kind: "savings", balance: 9200, vis: "shared" },
  { owner: "luis", name: "Fondo indexado", kind: "investment", balance: 6400, vis: "personal" },
  { owner: "luis", name: "Préstamo del coche", kind: "debt", balance: -4200, vis: "shared" },
];

const CONTRIBUTIONS = [
  { days: -170, amount: 5000, by: "ana" },
  { days: -150, amount: 5000, by: null },
  { days: -130, amount: 4000, by: "luis" },
  { days: -110, amount: 4000, by: null },
  { days: -95, amount: 4000, by: "ana" },
  { days: -80, amount: 3000, by: "luis" },
  { days: -65, amount: 3000, by: null },
  { days: -50, amount: 3000, by: "ana" },
  { days: -30, amount: 5000, by: "luis" },
  { days: -12, amount: 5000, by: null },
];

const HOUSE_PAYMENTS = [
  { concept: "Reserva (cantidad a cuenta)", amount: 5000, due: -120, paid: -118 },
  { concept: "Primer pago (10 %)", amount: 28500, due: -60, paid: -58 },
  { concept: "Segundo pago (cimentación)", amount: 28500, due: 25, paid: null },
  { concept: "Tercer pago (cerramiento)", amount: 28500, due: 150, paid: null },
];

const MORTGAGES = [
  {
    bank: "CaixaBank", type: "fixed", principal: 228000, term_years: 30, fixed_rate: 2.95, fixed_years: 0, spread: 0, euribor: 2.2,
    bonuses: [
      { name: "Nómina", reduction: 0.5, annualCost: 0, enabled: true },
      { name: "Seguro de hogar", reduction: 0.25, annualCost: 300, enabled: true },
    ],
    opening_fee_pct: 0, upfront_costs: 1200, is_favorite: true,
  },
  {
    bank: "BBVA", type: "mixed", principal: 228000, term_years: 30, fixed_rate: 2.5, fixed_years: 10, spread: 0.99, euribor: 2.2,
    bonuses: [
      { name: "Nómina", reduction: 0.5, annualCost: 0, enabled: true },
      { name: "Seguro de vida", reduction: 0.3, annualCost: 240, enabled: false },
    ],
    opening_fee_pct: 0.5, upfront_costs: 900, is_favorite: false,
  },
  {
    bank: "Santander", type: "variable", principal: 228000, term_years: 25, fixed_rate: 0, fixed_years: 0, spread: 1.25, euribor: 2.2,
    bonuses: [{ name: "Tarjetas", reduction: 0.25, annualCost: 120, enabled: true }],
    opening_fee_pct: 0.25, upfront_costs: 1100, is_favorite: false,
  },
];

const SNAGS = [
  { room: "Cocina", description: "Grifo con goteo constante", severity: "medium", status: "reported" },
  { room: "Baño", description: "Junta de la ducha sin sellar", severity: "high", status: "open" },
  { room: "Salón", description: "Rozadura en el parqué", severity: "low", status: "fixed" },
  { room: "Terraza", description: "Desagüe sin pendiente", severity: "medium", status: "open" },
];

const WEDDING_ITEMS = [
  { category: "finca-catering", name: "Finca y catering Los Olivos", vendor: "Los Olivos", status: "booked", budgeted: 14000, contracted: 13800 },
  { category: "foto-video", name: "Fotografía y vídeo", vendor: "Marta R.", status: "quoted", budgeted: 3000, contracted: 0 },
  { category: "musica", name: "DJ y música", vendor: null, status: "contacted", budgeted: 1200, contracted: 0 },
  { category: "vestuario", name: "Vestido a medida", vendor: "Atelier Sol", status: "booked", budgeted: 2800, contracted: 2750 },
  { category: "flores", name: "Flores y decoración", vendor: null, status: "idea", budgeted: 1800, contracted: 0 },
  { category: "invitaciones", name: "Papelería", vendor: null, status: "idea", budgeted: 300, contracted: 0 },
  { category: "alianzas", name: "Alianzas", vendor: "Joyería Alba", status: "quoted", budgeted: 450, contracted: 0 },
  { category: "transporte", name: "Autobús para invitados", vendor: null, status: "discarded", budgeted: 400, contracted: 0 },
  { category: "viaje", name: "Viaje de novios", vendor: null, status: "idea", budgeted: 4000, contracted: 0 },
];

// Pagos por índice en WEDDING_ITEMS. due: días desde hoy; paid: días desde hoy o null.
const WEDDING_PAYMENTS = [
  { item: 0, concept: "Señal de la finca", amount: 2800, due: -90, paid: -90 },
  { item: 0, concept: "Segundo plazo de la finca", amount: 5000, due: 5, paid: null },
  { item: 0, concept: "Resto de la finca", amount: 6000, due: 150, paid: null },
  { item: 3, concept: "Señal del vestido", amount: 1000, due: -60, paid: -60 },
  { item: 3, concept: "Segundo pago del vestido", amount: 1000, due: 40, paid: null },
  { item: 3, concept: "Pago final del vestido", amount: 1750, due: 200, paid: null },
  { item: 1, concept: "Anticipo de fotografía", amount: 600, due: 20, paid: null },
  { item: 2, concept: "Reserva del DJ", amount: 200, due: -30, paid: -30 },
];

// ───────────────────────── Construcción de transacciones ─────────────────────────
/** Ajusta la última fila de una categoría en el mes para que el total sea exacto. */
function setMonthTotal(defs, category, monthKey, target) {
  const rows = defs.filter((d) => d.cat === category && d.date.startsWith(monthKey));
  const last = rows[rows.length - 1];
  if (!last) fail(`Sin movimientos de ${category} en ${monthKey} para fijar el total`);
  const others = rows.slice(0, -1).reduce((sum, d) => sum + d.amount, 0);
  const value = Math.round((target - others) * 100) / 100;
  if (value <= 0) fail(`El total de ${category} en ${monthKey} no es alcanzable`);
  last.amount = value;
}

function buildTransactionDefs() {
  const defs = [];

  for (const monthKey of [...HISTORY_MONTHS, NEXT_MONTH]) {
    const monthIndex = HISTORY_MONTHS.indexOf(monthKey);

    for (const r of RECURRING) {
      if (monthKey === NEXT_MONTH && !r.nextMonth) continue;
      if (r.freq === "yearly" && monthKey.slice(5) !== r.start.slice(5, 7)) continue;
      const date = dayInMonth(monthKey, r.day);
      if (date < r.start) continue;
      if (date > TODAY && monthKey !== NEXT_MONTH) continue;
      defs.push({ owner: r.owner, paid: r.paid, vis: r.vis, kind: r.kind, amount: r.amount, date, desc: r.name, cat: r.cat, recurring: r.name });
    }

    if (monthIndex < 0) continue; // enero de 2027: solo cargos recurrentes
    MANUAL.forEach((tpl, j) => {
      tpl.days.forEach((day, k) => {
        const date = dayInMonth(monthKey, day);
        if (date > TODAY) return;
        const amount = tpl.amounts[(monthIndex + j + k) % tpl.amounts.length];
        const owner = (monthIndex + j + k) % 2 === 0 ? "ana" : "luis";
        defs.push({ owner, paid: owner, vis: tpl.vis, kind: "expense", amount, date, desc: tpl.desc, cat: tpl.cat, recurring: null });
      });
    });
  }

  // Gasto del mes en curso fijado a propósito: supermercado al 85 % y restaurantes al 115 %.
  setMonthTotal(defs, "Supermercado", CURRENT_MONTH, 382.5);
  setMonthTotal(defs, "Restaurantes", CURRENT_MONTH, 138.4);
  return defs;
}

// ───────────────────────── Programa principal ─────────────────────────
async function main() {
  if (!url || !publishableKey || !secretKey) {
    fail("Faltan variables. Usa: node --env-file=.env.local scripts/seed.mjs (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY).");
  }
  const host = new URL(url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    fail(`Este script solo puede ejecutarse contra Supabase local (127.0.0.1 o localhost). Host recibido: ${host}. Cancelado.`);
  }

  const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  await resetDemo(admin);

  // Cuentas: el trigger de auth.users crea perfil, hogar, categorías, proyecto de casa y boda.
  const ids = {};
  for (const [key, u] of Object.entries(USERS)) {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { display_name: u.name },
    });
    if (error) fail(`No se pudo crear ${u.email}: ${error.message}`);
    ids[key] = data.user.id;
  }

  const sessions = {};
  for (const key of OWNER_KEYS) sessions[key] = await signIn(USERS[key].email);
  const cli = { ana: sessions.ana.client, luis: sessions.luis.client };

  // Vinculación de la pareja.
  const { data: invite, error: inviteError } = await cli.ana.rpc("create_invite");
  if (inviteError) fail(`create_invite: ${inviteError.message}`);
  const { error: acceptError } = await cli.luis.rpc("accept_invite", { invite_code: invite.code });
  if (acceptError) fail(`accept_invite: ${acceptError.message}`);

  // Insertar como la persona propietaria: RLS, created_by y household_id vienen de la base de datos.
  async function insertAs(table, items) {
    const out = [];
    for (const key of OWNER_KEYS) {
      const rows = items.filter((i) => i.owner === key).map((i) => i.row);
      out.push(...(await insertRows(cli[key], table, rows)));
    }
    return out;
  }

  for (const key of OWNER_KEYS) {
    await updateOne(cli[key], "household_members", { monthly_income: USERS[key].income }, { user_id: ids[key] });
  }

  const { data: categories, error: catError } = await cli.ana.from("categories").select("id,name");
  if (catError) fail(`Error en categories: ${catError.message}`);
  const catId = (name) => {
    const found = categories.find((c) => c.name === name);
    if (!found) fail(`Falta la categoría ${name}`);
    return found.id;
  };

  const { data: houseRow, error: hpError } = await cli.ana.from("house_projects").select("id").single();
  if (hpError) fail(`Error en house_projects: ${hpError.message}`);
  await updateOne(cli.ana, "house_projects", { price: 285000, region: "madrid" }, { id: houseRow.id });

  const { data: weddingRow, error: wError } = await cli.ana.from("weddings").select("id").single();
  if (wError) fail(`Error en weddings: ${wError.message}`);
  await updateOne(cli.ana, "weddings", { date: "2028-06-17", venue: "Finca Los Olivos (Segovia)", guests: 110, budget_total: 32000 }, { id: weddingRow.id });

  // Tareas.
  const taskItems = TASKS.map((x, i) => ({
    owner: x.a ?? "ana",
    row: {
      visibility: x.v,
      title: x.t,
      project: x.p,
      status: x.s,
      priority: x.pr,
      assignee_id: x.a ? ids[x.a] : null,
      due_date: x.d === null ? null : addDays(TODAY, x.d),
      due_time: x.tm ?? null,
      phase: x.ph ?? null,
      position: i,
      completed_at: x.c === undefined ? null : new Date(Date.now() - x.c * DAY_MS).toISOString(),
      tags: [],
    },
  }));
  const taskRows = await insertAs("tasks", taskItems);

  // Eventos.
  const eventItems = EVENTS.map((e) => {
    let starts;
    let ends;
    if (e.allDay) {
      const day = addDays(TODAY, e.off);
      starts = zonedToUtc(day, "00:00");
      ends = zonedToUtc(addDays(day, e.days), "00:00");
    } else {
      const day = e.seriesStart ?? addDays(TODAY, e.off);
      starts = zonedToUtc(day, e.tm[0]);
      ends = zonedToUtc(day, e.tm[1]);
    }
    return {
      owner: e.owner,
      row: {
        visibility: e.v,
        title: e.t,
        project: e.p,
        location: e.loc ?? null,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        all_day: e.allDay === true,
        rrule: e.rrule ?? null,
        assignee_id: ids[e.owner],
        tags: [],
      },
    };
  });
  const eventRows = await insertAs("events", eventItems);

  // Recurrentes y movimientos.
  const recurringItems = RECURRING.map((r) => ({
    owner: r.owner,
    row: {
      visibility: r.vis,
      name: r.name,
      kind: r.kind,
      amount: r.amount,
      category_id: catId(r.cat),
      paid_by: ids[r.paid],
      frequency: r.freq,
      start_date: r.start,
      is_subscription: r.sub,
      auto_create: true,
      active: true,
    },
  }));
  const recurringRows = await insertAs("recurring", recurringItems);
  const recurringId = Object.fromEntries(recurringRows.map((r) => [r.name, r.id]));

  const txDefs = buildTransactionDefs();
  const txItems = txDefs.map((d) => ({
    owner: d.owner,
    row: {
      visibility: d.vis,
      kind: d.kind,
      amount: d.amount,
      date: d.date,
      description: d.desc,
      category_id: catId(d.cat),
      paid_by: ids[d.paid],
      split: null,
      source: d.recurring ? "recurring" : "manual",
      recurring_id: d.recurring ? recurringId[d.recurring] : null,
    },
  }));
  const txRows = await insertAs("transactions", txItems);

  // Presupuestos, saldo entre ambos y patrimonio.
  await insertAs("budgets", BUDGETS.map((b) => ({
    owner: "ana",
    row: { category_id: catId(b.cat), monthly_amount: b.monthly, visibility: "shared" },
  })));

  await insertAs("settlements", [{
    owner: "luis",
    row: { from_user: ids.luis, to_user: ids.ana, amount: 180, date: addDays(TODAY, -6), note: "Reparto de la luz y la fibra", visibility: "shared" },
  }]);

  await insertAs("assets", ASSETS.map((a) => ({
    owner: a.owner,
    row: { name: a.name, kind: a.kind, balance: a.balance, visibility: a.vis },
  })));

  // Casa.
  await insertAs("house_contributions", CONTRIBUTIONS.map((c, i) => ({
    owner: OWNER_KEYS[i % 2],
    row: { contributed_by: c.by ? ids[c.by] : null, amount: c.amount, date: addDays(TODAY, c.days), note: "Aportación para la compra", visibility: "shared" },
  })));

  await insertAs("house_payments", HOUSE_PAYMENTS.map((p, i) => ({
    owner: OWNER_KEYS[i % 2],
    row: {
      concept: p.concept,
      amount: p.amount,
      due_date: addDays(TODAY, p.due),
      paid_date: p.paid === null ? null : addDays(TODAY, p.paid),
      visibility: "shared",
    },
  })));

  await insertAs("mortgage_offers", MORTGAGES.map((m, i) => ({
    owner: OWNER_KEYS[i % 2],
    row: { ...m, visibility: "shared" },
  })));

  await insertAs("snags", SNAGS.map((s, i) => ({ owner: OWNER_KEYS[i % 2], row: { ...s, visibility: "shared" } })));

  // Boda: ítems uno a uno para conocer sus ids y enlazar los pagos.
  const itemRows = [];
  for (let i = 0; i < WEDDING_ITEMS.length; i++) {
    const w = WEDDING_ITEMS[i];
    const owner = OWNER_KEYS[i % 2];
    const [row] = await insertRows(cli[owner], "wedding_items", [{ ...w, visibility: "shared" }]);
    itemRows.push(row);
  }
  for (const p of WEDDING_PAYMENTS) {
    await insertRows(cli.ana, "wedding_payments", [{
      visibility: "shared",
      item_id: itemRows[p.item].id,
      concept: p.concept,
      amount: p.amount,
      due_date: addDays(TODAY, p.due),
      paid_date: p.paid === null ? null : addDays(TODAY, p.paid),
      remind_days: 7,
    }]);
  }

  console.log("");
  console.log("Datos de demostración cargados en Supabase local.");
  console.log(`Hoy (Madrid): ${TODAY}`);
  console.log("Cuentas (contraseña para ambas: " + PASSWORD + "):");
  console.log(`  ${USERS.ana.email}  →  Ana`);
  console.log(`  ${USERS.luis.email}  →  Luis`);
  console.log(`Tareas: ${taskRows.length} · Eventos: ${eventRows.length} · Recurrentes: ${recurringRows.length}`);
  console.log(`Movimientos: ${txRows.length} · Presupuestos: ${BUDGETS.length} · Activos: ${ASSETS.length}`);
  console.log(`Aportaciones: ${CONTRIBUTIONS.length} · Pagos de casa: ${HOUSE_PAYMENTS.length} · Hipotecas: ${MORTGAGES.length} · Defectos: ${SNAGS.length}`);
  console.log(`Boda: ${WEDDING_ITEMS.length} proveedores · ${WEDDING_PAYMENTS.length} pagos`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
