import "server-only";
import cammesa from "./data/cammesa-centrales.json";
import registro from "./data/centrales.json";
import { eolicoPorCodigo } from "./eolicos";
import type { Fuente, Termica } from "./fuentes";
import { type FichaHidro, fichaHidro } from "./hidroelectricas";
import type { ProvinciaId } from "./provincias";
import { solarPorCodigo } from "./solares";
import { type FichaTermica, fichaTermica } from "./termicas";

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
  tecnologias?: Termica[];
  en: [number, number];
  mw: number | null;
  aislada?: true;
  aproximada?: true;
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
  /** Shared by the plants that stand on one site, too close together for any
   * zoom of the map to separate them. Absent when a plant stands alone. */
  sitio?: string;
  /** The dot marks the area: nobody publishes the exact place. */
  aproximada?: true;
  /** The wind or solar farm this plant is, or is a stage of. */
  parque?: {
    id: string;
    nombre: string;
    empresa: string | null;
    desde: number;
    /** The whole farm's capacity; only when it has more than one stage. */
    mw?: number;
  };
  /** On every hydro plant: its size class, river and company. */
  hidro?: FichaHidro;
  /** On every thermal plant: its machines and what it burns. */
  termica?: FichaTermica;
};

/** Plants CAMMESA measures under a code that has no capacity of its own: their
 * generation belongs to the plant that carries the capacity. */
const MEDIDA_EN: Record<string, string> = {
  // The two stages of the Mataco-San Jorge extension.
  MT32EO: "MAT3EO",
};

const POR_CODIGO = Object.entries(MEDIDA_EN).reduce<Record<string, Cammesa>>(
  (todas, [codigo, principal]) => {
    const { [codigo]: suelta, ...resto } = todas;
    const plant = resto[principal];
    if (!suelta?.mwh12 || !plant) return todas;
    return {
      ...resto,
      [principal]: { ...plant, mwh12: (plant.mwh12 ?? 0) + suelta.mwh12 },
    };
  },
  cammesa.centrales as Record<string, Cammesa>,
);
const REGISTRO = registro.centrales as Registro[];

export const REGISTRO_URL = registro.sourceUrl;

const TODAS: Central[] = REGISTRO.map((plant, i) => {
  const medida = plant.codigo ? POR_CODIGO[plant.codigo] : undefined;
  const parque = plant.codigo
    ? (eolicoPorCodigo(plant.codigo) ?? solarPorCodigo(plant.codigo))
    : undefined;
  return {
    id: plant.codigo ?? `r${i}`,
    nombre: plant.nombre,
    fuente: plant.fuente,
    // CAMMESA's province when it has one: a dam on a border river counts where
    // its energy is counted, or the dot and the province's total disagree.
    provincia: medida?.provincia ?? plant.provincia,
    en: plant.en,
    mw: medida?.mw ?? plant.mw,
    // Zero is a measurement: a plant that stood still for a year is not a plant
    // nobody measures.
    ...(medida?.mwh12 !== undefined ? { mwh12: medida.mwh12 } : {}),
    ...(plant.aislada ? { aislada: true as const } : {}),
    ...(medida?.mw === undefined && plant.mw !== null
      ? { registro: true as const }
      : {}),
    ...(plant.aproximada ? { aproximada: true as const } : {}),
    ...(parque
      ? {
          parque: {
            id: parque.id,
            nombre: parque.nombre,
            empresa: parque.empresa,
            desde: parque.desde,
            ...(parque.codigos.length > 1 ? { mw: parque.mw } : {}),
          },
        }
      : {}),
    ...(plant.fuente === "hidro"
      ? { hidro: fichaHidro(plant.codigo, plant.nombre) }
      : {}),
    ...(plant.fuente === "termica"
      ? { termica: fichaTermica(plant.codigo, plant.tecnologias ?? []) }
      : {}),
  };
});

/** Under this many kilometres apart, two plants are one place on the map. */
const MISMO_SITIO_KM = 1;

/** Groups plants of one source by site, following neighbours of neighbours. */
function agruparSitios(centrales: readonly Central[]): readonly Central[] {
  const sitio = centrales.map((_, i) => i);
  const raiz = (i: number): number => (sitio[i] === i ? i : raiz(sitio[i]));
  centrales.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = centrales[j];
      if (a.fuente !== b.fuente) continue;
      const dy = (a.en[1] - b.en[1]) * 111;
      const dx =
        (a.en[0] - b.en[0]) * 111 * Math.cos((a.en[1] * Math.PI) / 180);
      if (Math.hypot(dx, dy) < MISMO_SITIO_KM) sitio[raiz(i)] = raiz(j);
    }
  });
  const raices = centrales.map((_, i) => raiz(i));
  return centrales.map((central, i) =>
    raices.filter((r) => r === raices[i]).length > 1
      ? { ...central, sitio: centrales[raices[i]].id }
      : central,
  );
}

export const CENTRALES: readonly Central[] = agruparSitios(TODAS);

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
