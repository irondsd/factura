// The three nuclear plants of the atlas: what CAMMESA measures of each, month
// by month, and the handful of facts about them that no data file carries.
//
// The numbers are `data/cammesa-nuclear.json`, rebuilt by `bun run data:energia`
// and never edited by hand. The facts are here, each read off the operator's
// own site (na-sa.com.ar). `estado` is the one that goes stale: check the front
// page of that site at every refresh and move `ESTADO_CONSULTADO` with it.
//
// Client-safe: the map's card and the calculator read it in the browser.

import raw from "./data/cammesa-nuclear.json";

export const NUCLEAR_FETCHED = raw.fetched;
export const NUCLEAR_URL = raw.sourceUrl;
export const NUCLEAR_MESES: readonly string[] = raw.months;

export const OPERADOR_NUCLEAR = "Nucleoeléctrica Argentina (NA-SA)";
export const NASA_URL = "https://www.na-sa.com.ar/es";
/** The day the operator's site was read for `estado`. */
export const ESTADO_CONSULTADO = "2026-12-26";

/** `extension`: shut down for the works that extend its life. */
export type EstadoNuclear = "operacion" | "extension";

export const NUCLEAR_IDS = ["atucha-1", "atucha-2", "embalse"] as const;
export type NuclearId = (typeof NUCLEAR_IDS)[number];

type Hechos = {
  id: NuclearId;
  /** CAMMESA's plant code, and the plant's id on the map. */
  codigo: keyof typeof raw.centrales;
  nombre: string;
  localidad: string;
  provincia: string;
  /** Day or year it was first connected to the grid. */
  conectada: string;
  reactor: string;
  combustible: string;
  estado: EstadoNuclear;
  url: string;
};

const HECHOS: readonly Hechos[] = [
  {
    id: "atucha-1",
    codigo: "ATUC",
    nombre: "Atucha I",
    localidad: "Lima, partido de Zárate",
    provincia: "Buenos Aires",
    conectada: "1974-03-19",
    reactor: "Agua pesada, recipiente de presión",
    combustible: "Uranio levemente enriquecido (0,85\u00a0%)",
    estado: "extension",
    url: `${NASA_URL}/centrales-nucleares/atucha-1`,
  },
  {
    id: "atucha-2",
    codigo: "ATU2",
    nombre: "Atucha II",
    localidad: "Lima, partido de Zárate",
    provincia: "Buenos Aires",
    conectada: "2014-06-27",
    reactor: "Agua pesada, recipiente de presión",
    combustible: "Uranio natural",
    estado: "operacion",
    url: `${NASA_URL}/centrales-nucleares/atucha-2`,
  },
  {
    id: "embalse",
    codigo: "EMBA",
    nombre: "Embalse",
    localidad: "Costa sur del embalse del Río Tercero",
    provincia: "Córdoba",
    conectada: "1983",
    reactor: "Agua pesada, tubos de presión (CANDU)",
    combustible: "Uranio natural",
    estado: "operacion",
    url: `${NASA_URL}/centrales-nucleares/embalse`,
  },
];

export type Nuclear = Hechos & {
  mw: number;
  /** Net generation, one value per month of `NUCLEAR_MESES`, MWh. */
  mwh: readonly number[];
  /** The last twelve months, MWh. */
  mwh12: number;
};

if (Object.keys(raw.centrales).length !== HECHOS.length) {
  throw new Error("cammesa-nuclear.json has a plant nucleares.ts does not");
}

export const NUCLEARES: readonly Nuclear[] = HECHOS.map((hechos) => {
  const { mw, mwh } = raw.centrales[hechos.codigo];
  if (mwh.length !== NUCLEAR_MESES.length) {
    throw new Error(`cammesa-nuclear.json: ${hechos.codigo} is missing months`);
  }
  return {
    ...hechos,
    mw,
    mwh,
    mwh12: mwh.slice(-12).reduce((s, v) => s + v, 0),
  };
});

const POR_CODIGO = new Map<string, Nuclear>(
  NUCLEARES.map((central) => [central.codigo, central]),
);
/** By the id the map uses; undefined for every other kind of plant. */
export const nuclearPorCodigo = (codigo: string): Nuclear | undefined =>
  POR_CODIGO.get(codigo);

export const NUCLEAR_MW = NUCLEARES.reduce((s, c) => s + c.mw, 0);
export const NUCLEAR_MWH12 = NUCLEARES.reduce((s, c) => s + c.mwh12, 0);

/** Installed nuclear capacity at the end of each year since 2002, MW; the last
 * year is up to the latest month. */
export const NUCLEAR_POTENCIA_ANUAL: readonly { anio: number; mw: number }[] =
  raw.potenciaAnual;

/** The years the capacity moved, and the first of the series. */
export const NUCLEAR_CAMBIOS = NUCLEAR_POTENCIA_ANUAL.filter(
  ({ mw }, i, serie) => i === 0 || mw !== serie[i - 1].mw,
);

/** How many homes using `kwhMes` a month would use as much electricity in a
 * year as the plant generated. An equivalence, not a supply: everything goes
 * into one grid. */
export const hogaresEquivalentes = (mwh12: number, kwhMes: number): number =>
  kwhMes > 0 ? (mwh12 * 1000) / (kwhMes * 12) : 0;
