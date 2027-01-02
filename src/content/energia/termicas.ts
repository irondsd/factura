import "server-only";
import cammesa from "./data/cammesa-centrales.json";
import raw from "./data/cammesa-termica.json";
import registro from "./data/centrales.json";
import { GENERACION_FUENTE } from "./atlas";
import type { Combustible } from "./emision";
import { TERMICAS, type Termica } from "./fuentes";
import type { ProvinciaId } from "./provincias";

// The thermal plants of the atlas, one per CAMMESA code with capacity. Nothing
// here is written by hand: the name is the registry's (tidied in
// `scripts/lib/centrales.ts`) and the rest is CAMMESA's, so a new plant needs
// no edit unless the registry does not list it.
//
// A code is not always a power station as people speak of it. Costanera has
// three: the large one, its Buenos Aires combined cycle and its engines. They
// stay apart because that is how each one is measured, and the page says so.
//
// Codes that only generate, with no capacity to their name, are mostly
// factories that sell what they do not use. They are in the country's totals
// and out of this list.
//
// Server-only, to keep CAMMESA's file out of the browser: client components get
// the rows as props.

type Medida = {
  mw?: number;
  mwh12?: number;
  provincia?: ProvinciaId;
};
const MEDIDAS = cammesa.centrales as Record<string, Medida>;
const MW = raw.centrales as Record<string, Partial<Record<Termica, number>>>;
const QUEMARON = raw.quemaron as Record<string, Combustible[] | undefined>;
const REGISTRO = new Map(registro.centrales.map((c) => [c.codigo, c]));

export const TERMICA_FETCHED = raw.fetched;

/** What the map's card and its filter know of a thermal plant. */
export type FichaTermica = {
  /** The kinds of machine it has, in the order of `TERMICAS`. */
  tecnologias: readonly Termica[];
  /** What it burned over the last twelve months; empty when it burned nothing
   * or nobody measures it. */
  combustibles: readonly Combustible[];
};

const tiene = (mw: Partial<Record<Termica, number>>): Termica[] =>
  TERMICAS.filter((t) => mw[t] !== undefined);

/** By CAMMESA's capacity when it has any: the registry still has machines that
 * were since turned into a combined cycle. */
export const fichaTermica = (
  codigo: string | null,
  delRegistro: readonly Termica[],
): FichaTermica => ({
  tecnologias: codigo && MW[codigo] ? tiene(MW[codigo]) : delRegistro,
  combustibles: (codigo && QUEMARON[codigo]) || [],
});

export type CentralTermica = FichaTermica & {
  /** CAMMESA's plant code. */
  id: string;
  nombre: string;
  provincia: ProvinciaId;
  /** Installed capacity, MW: all of it, and by kind of machine. */
  mw: number;
  mwPor: Partial<Record<Termica, number>>;
  /** Net generation over the last twelve months, MWh; null when CAMMESA
   * publishes none for the plant. */
  mwh12: number | null;
};

export const CENTRALES_TERMICAS: readonly CentralTermica[] = Object.entries(MW)
  .map(([id, mwPor]): CentralTermica => {
    const nombre = REGISTRO.get(id)?.nombre;
    const { mw, mwh12, provincia } = MEDIDAS[id] ?? {};
    if (!nombre) {
      throw new Error(
        `termicas.ts: the registry has no ${id}; add it to AGREGADAS in scripts/lib/centrales.ts`,
      );
    }
    if (mw === undefined || !provincia) {
      throw new Error(`termicas.ts: CAMMESA has no capacity for ${id}`);
    }
    return {
      id,
      nombre,
      provincia,
      mw,
      mwPor,
      mwh12: mwh12 ?? null,
      ...fichaTermica(id, []),
    };
  })
  .sort((a, b) => b.mw - a.mw || a.nombre.localeCompare(b.nombre, "es"));

/** By month on the atlas's axis, MWh. */
export const TERMICA_MWH: Record<Termica, readonly number[]> = raw.mwh;
/** What was burned, by month: gas in dam³, gasoil in m³, fuel oil and coal in
 * tonnes. */
export const CONSUMO: Record<Combustible, readonly number[]> = raw.consumo;
for (const serie of [
  ...Object.values(raw.mwh),
  ...Object.values(raw.consumo),
]) {
  if (serie.length !== GENERACION_FUENTE.termica.length) {
    throw new Error(
      "cammesa-termica.json and cammesa.json end in different months",
    );
  }
}

/** Installed capacity at the end of each year, MW; the last is up to the latest
 * month. */
export const TERMICA_POTENCIA_ANUAL: readonly ({
  anio: number;
} & Record<Termica, number>)[] = raw.potenciaAnual;

/** How many plants burned each fuel over the last twelve months, the ones with
 * no capacity to their name included. */
export const CENTRALES_POR_COMBUSTIBLE = (fuel: Combustible): number =>
  Object.values(QUEMARON).filter((quemo) => quemo?.includes(fuel)).length;

const DEL_REGISTRO = registro.centrales.filter((c) => c.fuente === "termica");

/** What the map shows and the list does not. */
export const TERMICAS_MAPA = {
  total: DEL_REGISTRO.length,
  /** Not wired to the national grid: a town's own generators. */
  aisladas: DEL_REGISTRO.filter((c) => "aislada" in c).length,
} as const;
