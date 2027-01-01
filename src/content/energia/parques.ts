import "server-only";
import cammesa from "./data/cammesa-centrales.json";
import { INICIO_12 } from "./atlas";
import type { Fuente } from "./fuentes";
import type { ProvinciaId } from "./provincias";

// What the wind page and the solar page do alike: turn CAMMESA's plant codes
// into the farms their owners present. `eolicos.ts` and `solares.ts` hold the
// facts, one farm a line; capacity and generation are always CAMMESA's, added
// up here.
//
// Server-only, to keep CAMMESA's file out of the browser: client components get
// the rows as props.

export type HechosParque = {
  id: string;
  nombre: string;
  /** Who runs it, or who owns it when nobody else is named. Null where no
   * source we trust names the owner. */
  empresa: string | null;
  /** Partido or departamento. */
  lugar: string;
  /** The year CAMMESA began to count the farm's capacity, not the year of its
   * opening ceremony or of its last extension. */
  desde: number;
  codigos: readonly string[];
};

export type Parque = HechosParque & {
  provincia: ProvinciaId;
  /** Installed capacity, MW. */
  mw: number;
  /** Net generation over the last twelve months, MWh. */
  mwh12: number;
  /** Capacity was added inside those twelve months, so they hold less than a
   * full year of the farm as it stands. */
  crecio: boolean;
};

export type PotenciaAnual = readonly { anio: number; mw: number }[];

export const farm = (
  id: string,
  nombre: string,
  empresa: string | null,
  lugar: string,
  desde: number,
  ...codigos: string[]
): HechosParque => ({ id, nombre, empresa, lugar, desde, codigos });

type Medida = {
  mw?: number;
  mwh12?: number;
  provincia?: ProvinciaId;
  fuente?: string;
};
const MEDIDAS = cammesa.centrales as Record<string, Medida>;

export const redondo = (v: number) => Math.round(v * 100) / 100;

/** The farms of one source, largest first, with CAMMESA's figures. Stops the
 * build on a code CAMMESA does not have, and on a plant with capacity that no
 * farm claims: it would have no name, owner or year on the page. */
export function armarParques(
  fuente: Fuente,
  hechos: readonly HechosParque[],
  habilitacion: Record<string, string>,
): { parques: readonly Parque[]; porCodigo: ReadonlyMap<string, Parque> } {
  const parques = hechos
    .map((h): Parque => {
      const partes = h.codigos.map((codigo) => {
        const medida = MEDIDAS[codigo];
        if (!medida) throw new Error(`${fuente}: CAMMESA has no ${codigo}`);
        return medida;
      });
      const provincia = partes[0].provincia;
      if (!provincia) throw new Error(`${fuente}: ${h.id} has no province`);
      return {
        ...h,
        provincia,
        mw: redondo(partes.reduce((s, p) => s + (p.mw ?? 0), 0)),
        mwh12: partes.reduce((s, p) => s + (p.mwh12 ?? 0), 0),
        crecio: h.codigos.some(
          (codigo) => (habilitacion[codigo] ?? "") >= INICIO_12,
        ),
      };
    })
    .sort((a, b) => b.mw - a.mw);
  const porCodigo = new Map(
    parques.flatMap((parque) =>
      parque.codigos.map((codigo) => [codigo, parque] as const),
    ),
  );
  const sinFicha = Object.entries(MEDIDAS)
    .filter(([codigo, m]) => m.fuente === fuente && !porCodigo.has(codigo))
    .map(([codigo]) => codigo);
  if (sinFicha.length > 0) {
    throw new Error(`no ${fuente} farm claims ${sinFicha.join(", ")}`);
  }
  return { parques, porCodigo };
}
