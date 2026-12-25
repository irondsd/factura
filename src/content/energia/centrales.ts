import "server-only";
import cammesa from "./data/cammesa-centrales.json";
import registro from "./data/centrales.json";
import type { Fuente } from "./fuentes";
import type { ProvinciaId } from "./provincias";

// The power plants of the atlas: the Secretaría de Energía registry, which
// knows where each one is, joined by plant code to CAMMESA, which knows how
// much capacity it has this month and what it generated.
//
// Server-only so the two source files stay out of the browser. The page hands
// the map the joined list, which is a third of their size.

type Registro = {
  codigo: string | null;
  nombre: string;
  fuente: Fuente;
  provincia: ProvinciaId;
  en: [number, number];
  mw: number | null;
  aislada?: true;
};

type Cammesa = {
  mw?: number;
  mwh12?: number;
  nombre?: string;
  provincia?: ProvinciaId;
  fuente?: Fuente;
};

export type Central = {
  id: string;
  nombre: string;
  fuente: Fuente;
  provincia: ProvinciaId;
  /** Longitude, latitude. */
  en: [number, number];
  /** Installed capacity in MW; null when neither source states it. */
  mw: number | null;
  /** Net generation over the last twelve months, MWh. Absent when CAMMESA does
   * not measure the plant. */
  mwh12?: number;
  /** Not wired to the national grid. */
  aislada?: true;
  /** The capacity is the registry's: CAMMESA has no installed capacity for this
   * plant in the latest month. */
  registro?: true;
};

const POR_CODIGO = cammesa.centrales as Record<string, Cammesa>;
const REGISTRO = registro.centrales as Registro[];

export const REGISTRO_URL = registro.sourceUrl;

export const CENTRALES: readonly Central[] = REGISTRO.map((plant, i) => {
  const medida = plant.codigo ? POR_CODIGO[plant.codigo] : undefined;
  return {
    id: plant.codigo ?? `r${i}`,
    nombre: plant.nombre,
    fuente: plant.fuente,
    // CAMMESA's province when it has one: a dam on a border river counts where
    // its energy is counted, or the dot and the province's total disagree.
    provincia: medida?.provincia ?? plant.provincia,
    en: plant.en,
    mw: medida?.mw ?? plant.mw,
    ...(medida?.mwh12 ? { mwh12: medida.mwh12 } : {}),
    ...(plant.aislada ? { aislada: true as const } : {}),
    ...(medida?.mw === undefined && plant.mw !== null
      ? { registro: true as const }
      : {}),
  };
});

/** Plants CAMMESA counts and the registry does not list, so they have no
 * coordinates and are missing from the map. */
const CODIGOS = new Set(REGISTRO.map((plant) => plant.codigo));
const SIN_UBICACION = Object.entries(POR_CODIGO).filter(
  ([codigo, plant]) => plant.mw && !CODIGOS.has(codigo),
);

export const COBERTURA = {
  total: CENTRALES.length,
  sinPotencia: CENTRALES.filter((c) => c.mw === null).length,
  sinUbicacion: SIN_UBICACION.length,
  sinUbicacionMw: SIN_UBICACION.reduce(
    (s, [, plant]) => s + (plant.mw ?? 0),
    0,
  ),
} as const;
