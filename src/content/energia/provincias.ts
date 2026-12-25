// The provinces of the energy atlas, and the names the sources call them by.
//
// CAMMESA has 22 jurisdictions, not 24: it folds the City of Buenos Aires into
// the province, and publishes nothing for Tierra del Fuego, whose grid is not
// connected to the national one. The atlas keeps that shape instead of
// splitting a figure nobody publishes — so «Buenos Aires» here is always
// province plus City, and says so wherever it is printed.
//
// No `server-only` and no imports: the map (client), the page (server) and the
// import scripts (bun) all read this.

export const PROVINCIA_IDS = [
  "buenos-aires",
  "catamarca",
  "chaco",
  "chubut",
  "cordoba",
  "corrientes",
  "entre-rios",
  "formosa",
  "jujuy",
  "la-pampa",
  "la-rioja",
  "mendoza",
  "misiones",
  "neuquen",
  "rio-negro",
  "salta",
  "san-juan",
  "san-luis",
  "santa-cruz",
  "santa-fe",
  "santiago-del-estero",
  "tierra-del-fuego",
  "tucuman",
] as const;

export type ProvinciaId = (typeof PROVINCIA_IDS)[number];

export type Provincia = {
  id: ProvinciaId;
  /** What the page prints. */
  nombre: string;
  /** What fits on the map at low zoom. */
  corto: string;
  /** INDEC's two-digit codes; two of them for Buenos Aires, which carries the
   * City. The georef boundary file is keyed by the same codes. */
  indec: readonly string[];
  /** Every spelling met in CAMMESA's spreadsheets and in the plant registry. */
  alias: readonly string[];
  /** Censo 2022, resultados definitivos (INDEC, cuadro 1). */
  poblacion: number;
};

export const PROVINCIAS: Record<ProvinciaId, Provincia> = {
  "buenos-aires": {
    id: "buenos-aires",
    nombre: "Buenos Aires y CABA",
    corto: "Buenos Aires",
    indec: ["06", "02"],
    alias: ["BUENOS AIRES", "CIUDAD AUTONOMA DE BUENOS"],
    poblacion: 17_523_996 + 3_121_707,
  },
  catamarca: {
    id: "catamarca",
    nombre: "Catamarca",
    corto: "Catamarca",
    indec: ["10"],
    alias: ["CATAMARCA"],
    poblacion: 429_562,
  },
  chaco: {
    id: "chaco",
    nombre: "Chaco",
    corto: "Chaco",
    indec: ["22"],
    alias: ["CHACO"],
    poblacion: 1_129_606,
  },
  chubut: {
    id: "chubut",
    nombre: "Chubut",
    corto: "Chubut",
    indec: ["26"],
    alias: ["CHUBUT"],
    poblacion: 592_621,
  },
  cordoba: {
    id: "cordoba",
    nombre: "Córdoba",
    corto: "Córdoba",
    indec: ["14"],
    alias: ["CORDOBA"],
    poblacion: 3_840_905,
  },
  corrientes: {
    id: "corrientes",
    nombre: "Corrientes",
    corto: "Corrientes",
    indec: ["18"],
    alias: ["CORRIENTES"],
    poblacion: 1_212_696,
  },
  "entre-rios": {
    id: "entre-rios",
    nombre: "Entre Ríos",
    corto: "Entre Ríos",
    indec: ["30"],
    alias: ["ENTRE RIOS"],
    poblacion: 1_425_578,
  },
  formosa: {
    id: "formosa",
    nombre: "Formosa",
    corto: "Formosa",
    indec: ["34"],
    alias: ["FORMOSA"],
    poblacion: 607_419,
  },
  jujuy: {
    id: "jujuy",
    nombre: "Jujuy",
    corto: "Jujuy",
    indec: ["38"],
    alias: ["JUJUY"],
    poblacion: 811_611,
  },
  "la-pampa": {
    id: "la-pampa",
    nombre: "La Pampa",
    corto: "La Pampa",
    indec: ["42"],
    alias: ["LA PAMPA"],
    poblacion: 361_859,
  },
  "la-rioja": {
    id: "la-rioja",
    nombre: "La Rioja",
    corto: "La Rioja",
    indec: ["46"],
    alias: ["LA RIOJA"],
    poblacion: 383_865,
  },
  mendoza: {
    id: "mendoza",
    nombre: "Mendoza",
    corto: "Mendoza",
    indec: ["50"],
    alias: ["MENDOZA"],
    poblacion: 2_043_540,
  },
  misiones: {
    id: "misiones",
    nombre: "Misiones",
    corto: "Misiones",
    indec: ["54"],
    alias: ["MISIONES"],
    poblacion: 1_278_873,
  },
  neuquen: {
    id: "neuquen",
    nombre: "Neuquén",
    corto: "Neuquén",
    indec: ["58"],
    alias: ["NEUQUEN"],
    poblacion: 710_814,
  },
  "rio-negro": {
    id: "rio-negro",
    nombre: "Río Negro",
    corto: "Río Negro",
    indec: ["62"],
    alias: ["RIO NEGRO"],
    poblacion: 750_768,
  },
  salta: {
    id: "salta",
    nombre: "Salta",
    corto: "Salta",
    indec: ["66"],
    alias: ["SALTA"],
    poblacion: 1_441_351,
  },
  "san-juan": {
    id: "san-juan",
    nombre: "San Juan",
    corto: "San Juan",
    indec: ["70"],
    alias: ["SAN JUAN"],
    poblacion: 822_853,
  },
  "san-luis": {
    id: "san-luis",
    nombre: "San Luis",
    corto: "San Luis",
    indec: ["74"],
    alias: ["SAN LUIS"],
    poblacion: 542_069,
  },
  "santa-cruz": {
    id: "santa-cruz",
    nombre: "Santa Cruz",
    corto: "Santa Cruz",
    indec: ["78"],
    alias: ["SANTA CRUZ"],
    poblacion: 337_226,
  },
  "santa-fe": {
    id: "santa-fe",
    nombre: "Santa Fe",
    corto: "Santa Fe",
    indec: ["82"],
    alias: ["SANTA FE"],
    poblacion: 3_544_908,
  },
  "santiago-del-estero": {
    id: "santiago-del-estero",
    nombre: "Santiago del Estero",
    corto: "Santiago",
    indec: ["86"],
    alias: ["SGO.DEL ESTERO", "SANTIAGO DEL ESTERO"],
    poblacion: 1_060_906,
  },
  "tierra-del-fuego": {
    id: "tierra-del-fuego",
    nombre: "Tierra del Fuego",
    corto: "T. del Fuego",
    indec: ["94"],
    alias: ["TIERRA DEL FUEGO"],
    poblacion: 185_732,
  },
  tucuman: {
    id: "tucuman",
    nombre: "Tucumán",
    corto: "Tucumán",
    indec: ["90"],
    alias: ["TUCUMAN"],
    poblacion: 1_731_820,
  },
};

const BY_ALIAS = new Map<string, ProvinciaId>(
  PROVINCIA_IDS.flatMap((id) =>
    PROVINCIAS[id].alias.map((alias) => [alias, id] as const),
  ),
);

const BY_INDEC = new Map<string, ProvinciaId>(
  PROVINCIA_IDS.flatMap((id) =>
    PROVINCIAS[id].indec.map((code) => [code, id] as const),
  ),
);

/** A source's spelling → our id. `undefined` for one never seen before, which
 * the importers treat as fatal: a renamed province is a province whose numbers
 * would otherwise go missing in silence. */
export const provinciaPorAlias = (name: string): ProvinciaId | undefined =>
  BY_ALIAS.get(name.trim().toUpperCase());

export const provinciaPorIndec = (code: string): ProvinciaId | undefined =>
  BY_INDEC.get(code);

/** The name to print. Every one is a proper noun; the pair CAMMESA publishes
 * together is the only one with a word to translate. */
export const nombreProvincia = (
  id: ProvinciaId,
  locale: "es" | "en",
): string =>
  locale === "en"
    ? PROVINCIAS[id].nombre.replace(" y ", " and ")
    : PROVINCIAS[id].nombre;

/** The one province CAMMESA has no figures for. */
export const SIN_DATOS: ProvinciaId = "tierra-del-fuego";
