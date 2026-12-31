import "server-only";
import {
  jurisdicciones,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import censo from "./censo-educacion.json";
import { ADULTOS, FUERA } from "./educacion";
import idh from "./idh.json";
import salud from "./salud-provincias.json";

// What /investigaciones/indice-de-desarrollo-humano-argentina knows, apart from
// UNDP Argentina's provincial index, which has a module of its own
// (`idh-pnud.ts`) because it may have to go.
//
// ── Refreshing ────────────────────────────────────────────────────────────
// `idh.json`: `bun run data:idh`, once a year, whole. See the script.
//
// `salud-provincias.json` is copied by hand from two PDFs:
//   `mortalidad`  DEIS, «Estadísticas vitales. Información básica», Serie 5,
//                 cuadro 33. Deaths under one year per 1.000 live births, by
//                 where the mother lives. Once a year: add a column.
//   `vida`        INDEC, «Estimaciones y proyecciones de población.
//                 Jurisdicciones. Años 2022-2040», cuadros 6, 7.1 and 7.2. It is
//                 published by sex only: no number for both exists, and the
//                 mean of the two would be one of our own.
// The census does not change.

export const HASTA = idh.hasta;
export const DESDE = idh.desde;
export const INFORME = idh.informe;
export const PUESTOS = idh.puestos;

export const PAISES = [...idh.paises].sort((a, b) => b.idh - a.idh);
export type Pais = (typeof PAISES)[number];
export const ARGENTINA = PAISES.find((p) => p.id === "ARG")!;

const series = idh.series as Record<"ARG" | "BRA" | "CHL" | "URY", number[]>;
export const SERIE_IDH = series.ARG.map((arg, i) => ({
  anio: DESDE + i,
  arg,
  bra: series.BRA[i],
  chl: series.CHL[i],
  ury: series.URY[i],
}));

/** Argentina, year by year: the index and the four numbers it is made of. */
export const DETRAS = idh.argentina.map(
  ([vida, esperados, promedio, ingreso], i) => ({
    anio: DESDE + i,
    idh: series.ARG[i],
    vida,
    esperados,
    promedio,
    ingreso,
  }),
);

const anios = salud.mortalidad.anios;
const mortalidad = salud.mortalidad.filas as Record<
  JurisdiccionId | "pais",
  number[]
>;
export const MORTALIDAD_HASTA = anios[anios.length - 1];
export const MORTALIDAD_DESDE = anios[0];
/** The mean of the last three years: in a province with two thousand births a
 * year, five deaths move the rate by two points and a half. */
const trienio = (id: JurisdiccionId | "pais") => {
  const tres = mortalidad[id].slice(-3);
  return tres.reduce((a, b) => a + b, 0) / tres.length;
};
export const MORTALIDAD_PAIS = {
  primera: mortalidad.pais[0],
  ultima: mortalidad.pais[anios.length - 1],
  trienio: trienio("pais"),
};

const vida = salud.vida.filas as Record<
  JurisdiccionId,
  { mujeres: number[]; varones: number[] }
>;
export const VIDA_ANIO = salud.vida.periodos[salud.vida.periodos.length - 1];

const cobertura = censo.salud as unknown as Record<
  JurisdiccionId | "pais",
  [number, number]
>;
const sinCobertura = (id: JurisdiccionId | "pais") =>
  (100 * cobertura[id][1]) / cobertura[id][0];
export const SIN_COBERTURA_PAIS = sinCobertura("pais");
export const FUERA_PAIS = FUERA.pais;
export const SECUNDARIO_PAIS = ADULTOS.pais;

export const PROVINCIAS = jurisdicciones.map((j) => ({
  id: j.id,
  nombre: j.nombre,
  nombreCorto: j.corto ?? j.nombre,
  mujeres: vida[j.id].mujeres.at(-1)!,
  varones: vida[j.id].varones.at(-1)!,
  mortalidad: trienio(j.id),
  mortalidadPrimera: mortalidad[j.id][0],
  mortalidadUltima: mortalidad[j.id][anios.length - 1],
  secundario: ADULTOS[j.id],
  fuera: FUERA[j.id],
  sinCobertura: sinCobertura(j.id),
}));
export type Provincia = (typeof PROVINCIAS)[number];
