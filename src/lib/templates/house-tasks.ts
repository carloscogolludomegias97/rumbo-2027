import type { Enums } from "@/lib/supabase/database.types";

/**
 * Checklist de compra de vivienda nueva en España. Orientativo: confirma plazos
 * y requisitos con el notario, el banco y el promotor.
 *
 * `monthsBefore` se cuenta respecto a la fecha de entrega de llaves
 * (`house_projects.target_date`). Los valores negativos son posteriores.
 */

export const HOUSE_PHASES = [
  { id: "reserva", label: "Reserva" },
  { id: "pagos", label: "Pagos" },
  { id: "obra", label: "Obra" },
  { id: "visita", label: "Visita" },
  { id: "financiacion", label: "Financiación (tasación y FEIN)" },
  { id: "escrituras", label: "Escrituras" },
  { id: "suministros", label: "Suministros" },
  { id: "mudanza", label: "Mudanza" },
] as const;

export type HousePhaseId = (typeof HOUSE_PHASES)[number]["id"];

export interface HouseTaskTemplate {
  phase: HousePhaseId;
  title: string;
  notes?: string;
  priority: Enums<"priority">;
  monthsBefore: number;
}

export const HOUSE_TASKS: HouseTaskTemplate[] = [
  // Reserva
  {
    phase: "reserva",
    title: "Visitar la promoción y revisar la documentación de la obra",
    notes: "Pide por escrito el plazo de entrega y el nombre de la promotora y de la constructora.",
    priority: "high",
    monthsBefore: 10,
  },
  {
    phase: "reserva",
    title: "Pedir nota simple del solar y de la promoción",
    notes: "En el Registro de la Propiedad: comprueba que la finca es de la promotora y que no tiene cargas.",
    priority: "high",
    monthsBefore: 10,
  },
  {
    phase: "reserva",
    title: "Verificar la licencia de obra y el proyecto visado",
    notes: "Pregunta en el ayuntamiento que la licencia de obras está vigente.",
    priority: "high",
    monthsBefore: 10,
  },
  {
    phase: "reserva",
    title: "Revisar el contrato de reserva antes de pagar",
    notes: "Lee penalizaciones por desistimiento y qué ocurre si la obra se retrasa.",
    priority: "urgent",
    monthsBefore: 9,
  },
  {
    phase: "reserva",
    title: "Exigir aval o seguro de cantidades a cuenta antes de entregar dinero",
    notes: "Es obligatorio para las cantidades entregadas antes de la escritura (Ley 57/1968 y LOE).",
    priority: "urgent",
    monthsBefore: 9,
  },

  // Pagos
  {
    phase: "pagos",
    title: "Calcular el calendario de pagos según el contrato",
    notes: "Anota cada cuota, su porcentaje sobre el precio y el hito de obra al que va ligada.",
    priority: "high",
    monthsBefore: 8,
  },
  {
    phase: "pagos",
    title: "Pagar la entrada en plazo y guardar el justificante",
    notes: "Pide recibo con el IVA desglosado y la referencia del aval o seguro.",
    priority: "high",
    monthsBefore: 7,
  },
  {
    phase: "pagos",
    title: "Comprobar que cada pago tiene su aval o seguro vigente",
    priority: "high",
    monthsBefore: 6,
  },
  {
    phase: "pagos",
    title: "Revisar el avance de obra antes de cada pago",
    notes: "Cada certificación debería coincidir con un hito real. Pide fotos o acta de visita.",
    priority: "medium",
    monthsBefore: 5,
  },
  {
    phase: "pagos",
    title: "Reservar liquidez para el último pago y los gastos de compra",
    notes: "Notaría, registro, gestoría y AJD se pagan aparte del precio.",
    priority: "urgent",
    monthsBefore: 3,
  },

  // Obra
  {
    phase: "obra",
    title: "Revisar la memoria de calidades y anexarla al contrato",
    notes: "Materiales y acabados deben figurar en el contrato, no solo en la web comercial.",
    priority: "high",
    monthsBefore: 6,
  },
  {
    phase: "obra",
    title: "Visitar la obra con un arquitecto técnico independiente",
    notes: "Revisa estructura, impermeabilizaciones y instalaciones antes de cubrirlas.",
    priority: "medium",
    monthsBefore: 4,
  },
  {
    phase: "obra",
    title: "Confirmar el seguro decenal y la garantía de la promotora",
    notes: "Es obligatorio en obra nueva (art. 19 LOE). Pide el certificado.",
    priority: "high",
    monthsBefore: 3,
  },
  {
    phase: "obra",
    title: "Pedir el certificado final de obra y la licencia de primera ocupación",
    notes: "Sin ellos la vivienda no puede habitarse ni darse de alta en los suministros.",
    priority: "urgent",
    monthsBefore: 1,
  },

  // Visita
  {
    phase: "visita",
    title: "Recorrido de entrega con lista de defectos",
    notes: "Anota cada defecto por estancia con fotos y exige fecha de reparación por escrito.",
    priority: "urgent",
    monthsBefore: 1,
  },
  {
    phase: "visita",
    title: "Probar grifería, electricidad, humedades y carpinterías",
    notes: "Abre y cierra puertas y ventanas, enciende todos los enchufes y revisa la presión del agua.",
    priority: "high",
    monthsBefore: 1,
  },
  {
    phase: "visita",
    title: "Pedir el certificado de eficiencia energética",
    notes: "Es obligatorio en la compraventa de una vivienda.",
    priority: "medium",
    monthsBefore: 0,
  },
  {
    phase: "visita",
    title: "Firmar el acta de entrega de llaves con los pendientes anotados",
    notes: "No firmes sin dejar por escrito todos los defectos y su plazo de reparación.",
    priority: "urgent",
    monthsBefore: 0,
  },

  // Financiación (tasación y FEIN)
  {
    phase: "financiacion",
    title: "Pedir ofertas hipotecarias y comparar la TAE",
    notes: "Compara la TAE con bonificaciones y gastos de apertura, no solo el tipo nominal.",
    priority: "high",
    monthsBefore: 6,
  },
  {
    phase: "financiacion",
    title: "Solicitar la tasación oficial de la vivienda",
    notes: "La encarga el banco a una tasadora homologada por el Banco de España.",
    priority: "high",
    monthsBefore: 3,
  },
  {
    phase: "financiacion",
    title: "Revisar la FEIN que entrega el banco",
    notes: "La ficha europea debe entregarse al menos 10 días antes de la firma (Ley 5/2019).",
    priority: "urgent",
    monthsBefore: 1,
  },
  {
    phase: "financiacion",
    title: "Pedir el acta previa en la notaría",
    notes: "Permite revisar con el notario las condiciones del préstamo antes de la firma.",
    priority: "high",
    monthsBefore: 1,
  },
  {
    phase: "financiacion",
    title: "Contratar los seguros que exige el banco",
    notes: "Revisa coberturas y si puedes elegir compañía; algunos seguros ligados rebajan el tipo.",
    priority: "medium",
    monthsBefore: 1,
  },

  // Escrituras
  {
    phase: "escrituras",
    title: "Revisar el proyecto de escritura con el notario",
    notes: "Comprueba precio, IVA, AJD, gastos y las cantidades ya pagadas.",
    priority: "urgent",
    monthsBefore: 0,
  },
  {
    phase: "escrituras",
    title: "Comprobar que el precio incluye el IVA y la cuota de AJD",
    notes: "El IVA y el AJD se calculan con el tipo de tu comunidad autónoma.",
    priority: "high",
    monthsBefore: 0,
  },
  {
    phase: "escrituras",
    title: "Firmar la escritura de compraventa y de préstamo",
    notes: "Lleva el DNI original, el justificante de la transferencia y el de los seguros.",
    priority: "urgent",
    monthsBefore: 0,
  },
  {
    phase: "escrituras",
    title: "Presentar el impuesto de AJD en plazo",
    notes: "Modelo de tu comunidad autónoma. El plazo habitual es de 30 días hábiles desde la firma.",
    priority: "urgent",
    monthsBefore: -1,
  },
  {
    phase: "escrituras",
    title: "Inscribir la escritura en el Registro de la Propiedad",
    notes: "Pide la nota simple actualizada para confirmar que la vivienda está a tu nombre.",
    priority: "high",
    monthsBefore: -1,
  },

  // Suministros
  {
    phase: "suministros",
    title: "Pedir los boletines de electricidad y de gas",
    notes: "Los certificados de instalación los entrega la promotora y los exige la compañía para el alta.",
    priority: "high",
    monthsBefore: 0,
  },
  {
    phase: "suministros",
    title: "Dar de alta la luz, el agua y el gas a tu nombre",
    priority: "high",
    monthsBefore: 0,
  },
  {
    phase: "suministros",
    title: "Comunicar tu alta a la comunidad de propietarios y al ayuntamiento",
    notes: "Así recibirás las derramas y el IBI a tu nombre.",
    priority: "medium",
    monthsBefore: -1,
  },
  {
    phase: "suministros",
    title: "Contratar internet y revisar la instalación de telecomunicaciones",
    priority: "low",
    monthsBefore: -1,
  },

  // Mudanza
  {
    phase: "mudanza",
    title: "Contratar la mudanza y el seguro de transporte",
    priority: "medium",
    monthsBefore: -1,
  },
  {
    phase: "mudanza",
    title: "Contratar el seguro de hogar desde la entrega de llaves",
    notes: "Tu vivienda debe estar asegurada desde el primer día.",
    priority: "high",
    monthsBefore: 0,
  },
  {
    phase: "mudanza",
    title: "Empadronarte en la nueva vivienda",
    notes: "Cambio de domicilio en el padrón del municipio.",
    priority: "high",
    monthsBefore: -1,
  },
  {
    phase: "mudanza",
    title: "Actualizar la dirección en el banco, Hacienda, seguros y trabajo",
    priority: "medium",
    monthsBefore: -1,
  },
];
