// How much electricity a home uses, by jurisdiction.
//
// Two sources, for two different things, and they must not be swapped:
//
// - The LEVEL is what distributors billed to homes, divided by their
//   residential users: «Informe Estadístico del Sector Eléctrico 2016». It is
//   old, and it is the last official count with every province.
// - The SHAPE OF THE YEAR is CAMMESA's residential demand, which is current and
//   monthly.
//
// CAMMESA's residential demand is not the consumption of homes. It is the
// energy distributors take from the grid for them, with what is lost or never
// billed on the way: in 2016 it was 63.503 GWh, against 43.391 billed. Divided
// by the population it would put an average home a third below «the average»,
// and would rank provinces by their losses. Month against month of one
// province, most of that cancels out, and that is the only use made of it here.

import {
  type JurisdiccionId,
  jurisdiccion,
  jurisdicciones,
} from "@/content/shared/jurisdicciones";
import {
  ANIOS,
  DEMANDA_TIPO,
  MESES,
  PROVINCIAS_CON_DATOS,
  residencialProvincia,
} from "./atlas";
import type { ConsumoProvincia, Indice, Referencia } from "./consumo-calculo";
import raw from "./data/consumo-residencial.json";
import { nombreProvincia, type ProvinciaId, SIN_DATOS } from "./provincias";

type Facturado = { mwh: number; usuarios: number; estimado?: boolean };

const DATA: {
  anio: number;
  pais: Facturado;
  jurisdicciones: Record<JurisdiccionId, Facturado>;
} = raw;

export const CONSUMO_ANIO = DATA.anio;
export const ANUARIO_URL =
  "https://datos.energia.gob.ar/dataset/anuarios-de-energia-electrica";

const porMes = ({ mwh, usuarios }: Facturado) => (mwh * 1000) / usuarios / 12;

/** The country's billed kWh per home and month. It includes the two provinces
 * whose figures the report estimated. */
export const CONSUMO_PAIS = porMes(DATA.pais);

export type ConsumoJurisdiccion = {
  id: JurisdiccionId;
  nombre: string;
  /** Null for Corrientes and Formosa: their distributor did not answer, and
   * the report estimated both the energy and the number of homes. */
  kwhMes: number | null;
};

export const CONSUMO: readonly ConsumoJurisdiccion[] = jurisdicciones.map(
  ({ id, nombre }) => {
    const fila = DATA.jurisdicciones[id];
    return { id, nombre, kwhMes: fila.estimado ? null : porMes(fila) };
  },
);

/** The ones with a figure, most consumption first. */
export const CONSUMO_ORDENADO = CONSUMO.filter(
  (c): c is ConsumoJurisdiccion & { kwhMes: number } => c.kwhMes !== null,
).sort((a, b) => b.kwhMes - a.kwhMes);

// ── More recent, and not of the whole country ─────────────────────────────

/** Average of the month, over a year, from the two places that publish it. */
export const CONSUMO_RECIENTE = {
  /** «Residenciales» of the company's results: 10.621 GWh over the mean of
   * the customers at the end of 2024 and of 2025. Its informal settlements are
   * another line. 2016 is the same company in the yearbook. */
  edenor: {
    anio: 2025,
    kwhMes: 10_621e6 / ((2_973_286 + 3_019_427) / 2) / 12,
    antes: { anio: 2016, kwhMes: 9_876_252_290 / 2_517_982 / 12 },
    url: "https://www.edenor.com/files/investors/2026-03/Reporte_Resultados_Edenor_4T25_VF.pdf",
  },
  /** kWh billed in the year over the twelve monthly counts of users. From
   * November 2025 the series counts users another way, so 2025 and 2026 are not
   * comparable with this. */
  caba: {
    anio: 2024,
    kwhMes: 4_588_063_093 / 18_799_746,
    url: "https://www.estadisticaciudad.gob.ar/eyc/banco-datos/energia-electrica-kwh-facturada-por-tipo-de-publico-usuario-ciudad-de-buenos-aires-enero-de-2010-junio-de-2025/",
  },
} as const;

// ── The shape of the year ─────────────────────────────────────────────────

/** Each calendar month over the average one, all complete years together. */
function indice(serie: readonly number[]): Indice {
  const meses = Array<number>(12).fill(0);
  MESES.forEach((mes, i) => {
    if (ANIOS.includes(mes.slice(0, 4))) {
      meses[Number(mes.slice(5)) - 1] += serie[i];
    }
  });
  const media = meses.reduce((s, v) => s + v, 0) / 12;
  return meses.map((v) => v / media);
}

/** The years the shape is taken from: «2023 a 2025». */
export const ESTACION_ANIOS = `${ANIOS[0]} a ${ANIOS[ANIOS.length - 1]}`;
export const INDICE_PAIS = indice(DEMANDA_TIPO.residencial);

export const ESTACION: readonly ConsumoProvincia[] = PROVINCIAS_CON_DATOS.map(
  (id) => ({
    id,
    nombre: nombreProvincia(id, "es"),
    indice: indice(residencialProvincia(id)),
  }),
);

/** CAMMESA has the City and the province as one. */
const provinciaDe = (id: JurisdiccionId): ProvinciaId =>
  id === "caba" ? "buenos-aires" : id;

const indiceDe = (id: JurisdiccionId): Indice | null => {
  const provincia = provinciaDe(id);
  return provincia === SIN_DATOS
    ? null
    : ESTACION.find((e) => e.id === provincia)!.indice;
};

const conArticulo = (id: JurisdiccionId) =>
  id === "caba" || id === "buenos-aires"
    ? `la ${id === "caba" ? "Ciudad" : "provincia"} de Buenos Aires`
    : jurisdiccion(id).nombre;

export const REFERENCIA_PAIS: Referencia = {
  id: "pais",
  nombre: "Todo el país",
  en: "en todo el país",
  kwhMes: CONSUMO_PAIS,
  indice: INDICE_PAIS,
};

export const REFERENCIAS: readonly Referencia[] = CONSUMO.map((c) => ({
  ...c,
  en: `en ${conArticulo(c.id)}`,
  indice: indiceDe(c.id),
}));
