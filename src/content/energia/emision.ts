// CO₂ per kWh of the Argentine grid, month by month, and what a bill makes of it.
//
// ── Refreshing it ─────────────────────────────────────────────────────────
// `data/cammesa-emision.json` holds one line per month. `bun run data:energia`
// rewrites it from CAMMESA's own file (with the rest of the atlas) and brings
// every month published since the last run, so once every two or three months is
// fine. Commit the diff and deploy: the calculator, the chart, the tables and
// the years on offer all follow the data, and no text names a figure.
//
// A line can also be added by hand; the checks below stop the build if it is
// out of order, incomplete, or does not agree with itself.
//
// `data/factor-emision-oficial.json` is copied by hand from the Secretaría de
// Energía's workbook, which comes out every year or two. Add a line to `anios`.
//
// ── What the factor is ────────────────────────────────────────────────────
// CAMMESA's «EMISIONES UNITARIO OFERTA»: the CO₂ of the fuels burned in the
// country's plants, over everything the grid delivered, imports included.
// Imports, nuclear, hydro, wind, solar and biomass count as zero. Losses in the
// local networks are not in it.
//
// Client-safe and small on purpose: the calculator ships it to the browser, so
// it must not import `atlas.ts`, which carries every province.

import raw from "./data/cammesa-emision.json";
import oficial from "./data/factor-emision-oficial.json";

export const COMBUSTIBLES = ["gas", "gasoil", "fueloil", "carbon"] as const;
export type Combustible = (typeof COMBUSTIBLES)[number];

export type MesEmision = {
  /** "YYYY-MM" */
  mes: string;
  /** Grams of CO₂ per kWh delivered. */
  factor: number;
  /** MWh the grid delivered. */
  oferta: number;
} & Record<Combustible, { mwh: number; tco2: number }>;

const siguiente = (mes: string): string => {
  const [anio, m] = mes.split("-").map(Number);
  return m === 12
    ? `${anio + 1}-01`
    : `${anio}-${String(m + 1).padStart(2, "0")}`;
};

/** The series, or an error naming the line that is wrong. */
export function verificar(meses: readonly MesEmision[]): readonly MesEmision[] {
  meses.forEach((fila, i) => {
    const falla = (que: string) => {
      throw new Error(`cammesa-emision.json, ${fila.mes ?? i}: ${que}`);
    };
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(fila.mes)) falla("mes inválido");
    if (i > 0 && fila.mes !== siguiente(meses[i - 1].mes)) {
      falla(`debería ser ${siguiente(meses[i - 1].mes)}`);
    }
    const tco2 = COMBUSTIBLES.reduce((s, c) => s + fila[c]?.tco2, 0);
    // t/MWh → g/kWh.
    const propio = (tco2 / fila.oferta) * 1000;
    if (!(Math.abs(propio - fila.factor) <= fila.factor * 0.001)) {
      falla(`el factor dice ${fila.factor} y los combustibles dan ${propio}`);
    }
  });
  if (meses.length < 13) {
    throw new Error("cammesa-emision.json: hacen falta al menos trece meses");
  }
  return meses;
}

export const EMISIONES = verificar(raw.meses);
export const EMISION_FETCHED = raw.fetched;
export const CAMMESA_EMISION_URL = raw.sourceUrl;
export const FACTOR_OFICIAL = oficial.anios;
export const FACTOR_OFICIAL_URL = oficial.sourceUrl;

export const ULTIMO_EMISION = EMISIONES.length - 1;
/** The dirtiest month of the whole series: the top of every scale, so a bar
 * means the same whichever year is on screen. */
export const FACTOR_MAX = Math.max(...EMISIONES.map((m) => m.factor));

/** How many months a bill covers. */
export type Cubre = 1 | 2;

/** Grams per kWh for a bill whose last month is `i`. Two months weigh the same:
 * the bill does not say how its kWh were split between them. */
export const factorDe = (i: number, cubre: Cubre): number =>
  cubre === 2 && i > 0
    ? (EMISIONES[i].factor + EMISIONES[i - 1].factor) / 2
    : EMISIONES[i].factor;

/** kWh × g/kWh → kilograms. */
export const kgCO2 = (kwh: number, factor: number): number =>
  (kwh * factor) / 1000;

/** The twelve months a bill is compared within: the last twelve published, or a
 * calendar year that is complete. */
export type Ventana = { id: string; meses: readonly number[] };

const ULTIMOS: Ventana = {
  id: "ultimos",
  meses: Array.from({ length: 12 }, (_, k) => ULTIMO_EMISION - 11 + k),
};

/** The last twelve months first, then every complete year, newest first. */
export const VENTANAS: readonly Ventana[] = [
  ULTIMOS,
  ...[...new Set(EMISIONES.map(({ mes }) => mes.slice(0, 4)))]
    .map((id) => ({
      id,
      meses: EMISIONES.flatMap(({ mes }, i) => (mes.startsWith(id) ? [i] : [])),
    }))
    .filter(({ meses }) => meses.length === 12)
    .reverse(),
];

/** The window a month is shown in when nothing else was asked for. */
export const ventanaDe = (i: number): Ventana =>
  VENTANAS.find(({ meses }) => meses.includes(i)) ?? ULTIMOS;

/** The same calendar month inside another window. */
export const mismoMes = (i: number, ventana: Ventana): number =>
  ventana.meses.find(
    (k) => EMISIONES[k].mes.slice(5) === EMISIONES[i].mes.slice(5),
  ) ?? ventana.meses[11];

/** The cleanest and the dirtiest month of a window. */
export function extremos({ meses }: Ventana): { min: number; max: number } {
  const orden = [...meses].sort(
    (a, b) => EMISIONES[a].factor - EMISIONES[b].factor,
  );
  return { min: orden[0], max: orden[orden.length - 1] };
}

/** CO₂ over kWh for several months at once: weighted by what was delivered,
 * which is not the average of the monthly factors. */
export function factorPeriodo(meses: readonly number[]): number {
  const total = (f: (m: MesEmision) => number) =>
    meses.reduce((s, i) => s + f(EMISIONES[i]), 0);
  return (
    (total((m) => COMBUSTIBLES.reduce((s, c) => s + m[c].tco2, 0)) /
      total((m) => m.oferta)) *
    1000
  );
}

/** The factor of the last twelve months. */
export const FACTOR_12 = factorPeriodo(ULTIMOS.meses);
