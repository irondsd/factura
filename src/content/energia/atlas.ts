// What the energy atlas computes from CAMMESA's monthly series.
//
// Everything is derived here, once, from `data/cammesa.json` — totals, shares,
// ratios, twelve-month sums — so the map, the charts, the tables, the prose and
// the structured data cannot disagree about a number. The JSON is never edited
// by hand: `bun run data:energia` rebuilds it.
//
// Shared by client and server on purpose. The map recolours every province on
// every tick of the month slider, and that has to happen in the browser.

import raw from "./data/cammesa.json";
import { FUENTES, type Fuente } from "./fuentes";
import {
  PROVINCIA_IDS,
  PROVINCIAS,
  SIN_DATOS,
  type ProvinciaId,
} from "./provincias";

type SerieProvincia = {
  demanda: number[];
  residencial: number[];
  generacion: Partial<Record<Fuente, number[]>>;
};

const DATA = raw as unknown as {
  fetched: string;
  sourceUrl: string;
  months: string[];
  demanda: { residencial: number[]; comercial: number[]; grandes: number[] };
  provincias: Partial<Record<ProvinciaId, SerieProvincia>>;
  renovableLey: number[];
  intercambio: { importacion: number[]; exportacion: number[] };
  potencia: Record<Fuente, number>;
};

/** Every month in the series, "YYYY-MM", oldest first. */
export const MESES: readonly string[] = DATA.months;
export const PRIMER_MES = MESES[0];
export const ULTIMO_MES = MESES[MESES.length - 1];
export const ULTIMO_INDICE = MESES.length - 1;
/** The day the figures were read off CAMMESA's site. */
export const ATLAS_FETCHED = DATA.fetched;
export const CAMMESA_URL = DATA.sourceUrl;

/** The provinces with figures: every one but Tierra del Fuego. */
export const PROVINCIAS_CON_DATOS = PROVINCIA_IDS.filter(
  (id) => id !== SIN_DATOS,
);

const VACIA: readonly number[] = MESES.map(() => 0);

export const demandaProvincia = (id: ProvinciaId): readonly number[] =>
  DATA.provincias[id]?.demanda ?? VACIA;

export const residencialProvincia = (id: ProvinciaId): readonly number[] =>
  DATA.provincias[id]?.residencial ?? VACIA;

export const generacionProvinciaFuente = (
  id: ProvinciaId,
  fuente: Fuente,
): readonly number[] => DATA.provincias[id]?.generacion[fuente] ?? VACIA;

const sumar = (series: readonly (readonly number[])[]): number[] =>
  MESES.map((_, i) => series.reduce((total, serie) => total + serie[i], 0));

const GENERACION_PROVINCIA = Object.fromEntries(
  PROVINCIA_IDS.map((id) => [
    id,
    sumar(FUENTES.map((f) => generacionProvinciaFuente(id, f))),
  ]),
) as Record<ProvinciaId, number[]>;

export const generacionProvincia = (id: ProvinciaId): readonly number[] =>
  GENERACION_PROVINCIA[id];

/** National generation by source, MWh a month. */
export const GENERACION_FUENTE = Object.fromEntries(
  FUENTES.map((f) => [
    f,
    sumar(PROVINCIAS_CON_DATOS.map((id) => generacionProvinciaFuente(id, f))),
  ]),
) as Record<Fuente, number[]>;

export const GENERACION: readonly number[] = sumar(
  Object.values(GENERACION_FUENTE),
);
export const DEMANDA: readonly number[] = sumar(Object.values(DATA.demanda));
export const DEMANDA_TIPO = DATA.demanda;
export const IMPORTACION: readonly number[] = DATA.intercambio.importacion;
export const EXPORTACION: readonly number[] = DATA.intercambio.exportacion;
export const POTENCIA: Record<Fuente, number> = DATA.potencia;
export const POTENCIA_TOTAL = Object.values(POTENCIA).reduce(
  (s, mw) => s + mw,
  0,
);

/** The twelve months ending at `fin`, summed. The atlas's default window: a
 * single month says more about the weather than about the system. */
export const doceMeses = (
  serie: readonly number[],
  fin: number = ULTIMO_INDICE,
): number =>
  serie.slice(Math.max(0, fin - 11), fin + 1).reduce((s, v) => s + v, 0);

/** First month of the last twelve. */
export const INICIO_12 = MESES[MESES.length - 12];

export type FilaMezcla = {
  fuente: Fuente;
  mwh: number;
  /** Share of national generation, 0–100. */
  pct: number;
  mw: number;
};

/** The generation mix of the last twelve months, largest source first. */
export const MEZCLA: readonly FilaMezcla[] = FUENTES.map((fuente) => {
  const mwh = doceMeses(GENERACION_FUENTE[fuente]);
  return {
    fuente,
    mwh,
    pct: (mwh / doceMeses(GENERACION)) * 100,
    mw: POTENCIA[fuente],
  };
}).sort((a, b) => b.mwh - a.mwh);

export const pctFuente = (fuente: Fuente): number =>
  (MEZCLA.find((fila) => fila.fuente === fuente) as FilaMezcla).pct;

/** Calendar years with all twelve months published, oldest first. */
export const ANIOS: readonly string[] = [
  ...new Set(MESES.map((mes) => mes.slice(0, 4))),
].filter((anio) => MESES.filter((mes) => mes.startsWith(anio)).length === 12);

/** A source's share of generation over a calendar year, 0–100. */
export function pctAnual(fuente: Fuente, anio: string): number {
  const fin = MESES.indexOf(`${anio}-12`);
  return (
    (doceMeses(GENERACION_FUENTE[fuente], fin) / doceMeses(GENERACION, fin)) *
    100
  );
}

/** «Renovable» means two different things in Argentina, and the two are twenty
 * points apart. Ley 27.191 leaves out every dam above 50 MW, and its target is
 * a share of demand — so both of these are, too. */
export const RENOVABLE_LEY_PCT =
  (doceMeses(DATA.renovableLey) / doceMeses(DEMANDA)) * 100;
export const RENOVABLE_CON_HIDRO_PCT =
  ((doceMeses(GENERACION_FUENTE.hidro) +
    doceMeses(GENERACION_FUENTE.eolica) +
    doceMeses(GENERACION_FUENTE.solar) +
    doceMeses(GENERACION_FUENTE.bio)) /
    doceMeses(DEMANDA)) *
  100;

/** What the map can shade the provinces by. */
export const CAPAS = ["demanda", "generacion", "balance"] as const;
/** `fuente` is the generation of one source, for the page about that source;
 * it is not in `CAPAS` because the atlas's own map does not offer it. */
export type Capa = (typeof CAPAS)[number] | "fuente";

/** Class edges. Fixed for the whole series, not per month: a colour that means
 * a different number in January and in July cannot be animated. */
export const CORTES_GWH = [50, 150, 300, 600, 1200] as const;
/** The same for the generation of a single source, which is a smaller number. */
export const CORTES_FUENTE_GWH = [10, 50, 100, 250, 500] as const;
/** Generation as a share of the province's own demand, diverging at parity. */
export const CORTES_BALANCE = [25, 60, 90, 110, 200, 500] as const;

/** A province's value in one month: GWh, or per cent for `balance`. `null`
 * where CAMMESA publishes nothing. `fuente` is only read by the layer of that
 * name. */
export function valorProvincia(
  id: ProvinciaId,
  capa: Capa,
  mes: number,
  fuente?: Fuente,
): number | null {
  if (id === SIN_DATOS) return null;
  if (capa === "fuente") {
    return fuente ? generacionProvinciaFuente(id, fuente)[mes] / 1000 : null;
  }
  const demanda = demandaProvincia(id)[mes];
  const generacion = generacionProvincia(id)[mes];
  if (capa === "demanda") return demanda / 1000;
  if (capa === "generacion") return generacion / 1000;
  return demanda > 0 ? (generacion / demanda) * 100 : null;
}

/** Index of the class a value falls in, 0 up to `cortes.length`. */
export const claseDe = (valor: number, cortes: readonly number[]): number =>
  cortes.filter((corte) => valor >= corte).length;

export type FilaProvincia = {
  id: ProvinciaId;
  /** Twelve-month figures, MWh. */
  demanda: number;
  generacion: number;
  /** Generation over demand, per cent. */
  balance: number;
  /** The source that generated most there, null where nothing did. */
  principal: Fuente | null;
  /** kWh a month per inhabitant, every kind of consumption included. */
  porHabitante: number;
};

/** One row per province with data, largest demand first. */
export const TABLA_PROVINCIAS: readonly FilaProvincia[] =
  PROVINCIAS_CON_DATOS.map((id) => {
    const demanda = doceMeses(demandaProvincia(id));
    const generacion = doceMeses(generacionProvincia(id));
    const principal = FUENTES.map((f) => ({
      f,
      mwh: doceMeses(generacionProvinciaFuente(id, f)),
    })).sort((a, b) => b.mwh - a.mwh)[0];
    return {
      id,
      demanda,
      generacion,
      balance: (generacion / demanda) * 100,
      principal: principal.mwh > 0 ? principal.f : null,
      porHabitante: (demanda * 1000) / 12 / PROVINCIAS[id].poblacion,
    };
  }).sort((a, b) => b.demanda - a.demanda);
