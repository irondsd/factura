// The 24 jurisdictions of the country: 23 provinces and the City of Buenos
// Aires, each on its own.
//
// Not the energy atlas's list (`energia/provincias.ts`). That one folds the
// City into the province because CAMMESA does, and here the two are opposite
// ends of almost every ranking.
//
// No imports and no `server-only`: the maps (client), the figures (server) and
// the import scripts (bun) all read this.

export type JurisdiccionId = (typeof JURISDICCIONES)[number]["id"];

type Fila = {
  id: string;
  /** INDEC's two-digit code: the first two digits of every department's. */
  indec: string;
  nombre: string;
  /** What fits in a table or a select on a phone. */
  corto?: string;
};

export const JURISDICCIONES = [
  { id: "buenos-aires", indec: "06", nombre: "Provincia de Buenos Aires", corto: "Buenos Aires" }, // prettier-ignore
  { id: "caba", indec: "02", nombre: "Ciudad de Buenos Aires", corto: "CABA" },
  { id: "catamarca", indec: "10", nombre: "Catamarca" },
  { id: "chaco", indec: "22", nombre: "Chaco" },
  { id: "chubut", indec: "26", nombre: "Chubut" },
  { id: "cordoba", indec: "14", nombre: "Córdoba" },
  { id: "corrientes", indec: "18", nombre: "Corrientes" },
  { id: "entre-rios", indec: "30", nombre: "Entre Ríos" },
  { id: "formosa", indec: "34", nombre: "Formosa" },
  { id: "jujuy", indec: "38", nombre: "Jujuy" },
  { id: "la-pampa", indec: "42", nombre: "La Pampa" },
  { id: "la-rioja", indec: "46", nombre: "La Rioja" },
  { id: "mendoza", indec: "50", nombre: "Mendoza" },
  { id: "misiones", indec: "54", nombre: "Misiones" },
  { id: "neuquen", indec: "58", nombre: "Neuquén" },
  { id: "rio-negro", indec: "62", nombre: "Río Negro" },
  { id: "salta", indec: "66", nombre: "Salta" },
  { id: "san-juan", indec: "70", nombre: "San Juan" },
  { id: "san-luis", indec: "74", nombre: "San Luis" },
  { id: "santa-cruz", indec: "78", nombre: "Santa Cruz" },
  { id: "santa-fe", indec: "82", nombre: "Santa Fe" },
  { id: "santiago-del-estero", indec: "86", nombre: "Santiago del Estero" },
  { id: "tierra-del-fuego", indec: "94", nombre: "Tierra del Fuego" },
  { id: "tucuman", indec: "90", nombre: "Tucumán" },
] as const satisfies readonly Fila[];

export type Jurisdiccion = Fila & { id: JurisdiccionId };

export const jurisdicciones: readonly Jurisdiccion[] = JURISDICCIONES;

const POR_INDEC = new Map(jurisdicciones.map((j) => [j.indec, j]));
const POR_ID = new Map(jurisdicciones.map((j) => [j.id, j]));

/** From an INDEC code of any length: a province's, a department's or a town's. */
export const jurisdiccionDe = (codigo: string): Jurisdiccion => {
  const j = POR_INDEC.get(codigo.slice(0, 2));
  if (!j) throw new Error(`no jurisdiction for INDEC code ${codigo}`);
  return j;
};

export const jurisdiccion = (id: JurisdiccionId): Jurisdiccion =>
  POR_ID.get(id)!;
