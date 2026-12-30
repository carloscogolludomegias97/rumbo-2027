/**
 * Comunidades y ciudades autónomas: tipo de AJD para obra nueva y tipo indirecto
 * aplicable a la vivienda.
 *
 * ORIENTATIVO. Los tipos cambian y tienen tramos y excepciones (familia numerosa,
 * jóvenes, vivienda protegida). Confírmalos con la oficina tributaria de la
 * comunidad antes de tomar decisiones.
 */

export type TaxName = "IVA" | "IGIC" | "IPSI";

export interface Region {
  id: string;
  name: string;
  /** Tipo general de AJD (actos jurídicos documentados), en %. */
  ajdPct: number;
  /** Tipo indirecto de la vivienda nueva (IVA, IGIC o IPSI), en %. */
  vatPct: number;
  taxName: TaxName;
}

export const REGIONS: Region[] = [
  { id: "andalucia", name: "Andalucía", ajdPct: 1.2, vatPct: 10, taxName: "IVA" },
  { id: "aragon", name: "Aragón", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "asturias", name: "Asturias", ajdPct: 1.2, vatPct: 10, taxName: "IVA" },
  { id: "baleares", name: "Illes Balears", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "canarias", name: "Canarias", ajdPct: 1, vatPct: 7, taxName: "IGIC" },
  { id: "cantabria", name: "Cantabria", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "castilla-la-mancha", name: "Castilla-La Mancha", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "castilla-y-leon", name: "Castilla y León", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "cataluna", name: "Cataluña", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "extremadura", name: "Extremadura", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "galicia", name: "Galicia", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "madrid", name: "Comunidad de Madrid", ajdPct: 0.75, vatPct: 10, taxName: "IVA" },
  { id: "murcia", name: "Región de Murcia", ajdPct: 1.5, vatPct: 10, taxName: "IVA" },
  { id: "navarra", name: "Navarra", ajdPct: 0.5, vatPct: 10, taxName: "IVA" },
  { id: "pais-vasco", name: "País Vasco", ajdPct: 0, vatPct: 10, taxName: "IVA" },
  { id: "la-rioja", name: "La Rioja", ajdPct: 1, vatPct: 10, taxName: "IVA" },
  { id: "valencia", name: "Comunitat Valenciana", ajdPct: 1.4, vatPct: 10, taxName: "IVA" },
  { id: "ceuta", name: "Ceuta", ajdPct: 0.5, vatPct: 4, taxName: "IPSI" },
  { id: "melilla", name: "Melilla", ajdPct: 0.5, vatPct: 4, taxName: "IPSI" },
];
