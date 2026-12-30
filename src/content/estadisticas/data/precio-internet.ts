import "server-only";
import datos from "./precio-internet.json";

// What a fixed internet connection costs, over the file of
// `scripts/fetch-internet.ts`.
//
// ── Not a tariff ──────────────────────────────────────────────────────────
// Nobody publishes a national price of internet. What there is: the revenue of
// every provider and the number of connections. One divided by the other is
// what a connection brings in per month, promotions, bundles and companies'
// links included. That is why it is far below the list prices of the
// comparator, and why the two are never in one table.
//
// ── Thousands of pesos ────────────────────────────────────────────────────
// ENACOM's file does not state the unit of `ingresos`. Read as thousands of
// pesos it gives, for the second quarter of 2026, a figure in line with the
// revenue per customer Telecom and Telefónica report. Any other unit is off by
// a thousand.

type Fila = [string, number, number, number, number | null];

const filas = datos.serie as unknown as Fila[];
const conIpc = filas.filter((f) => f[4] !== null);
/** Every «real» figure is in pesos of this quarter: the last with data. */
export const PERIODO = conIpc[conIpc.length - 1][0];
const IPC_BASE = conIpc[conIpc.length - 1][4]!;

export type Trimestre = {
  periodo: string;
  /** Pesos of that quarter, per connection and month. */
  nominal: number;
  /** The same in pesos of `PERIODO`. */
  real: number;
  /** Average contracted Mbps. */
  mbps: number;
  /** `real` over `mbps`. */
  porMega: number;
};

export const SERIE: Trimestre[] = conIpc.map(
  ([periodo, ingresos, accesos, mbps, ipc]) => {
    const nominal = (ingresos * 1000) / 3 / accesos;
    const real = (nominal * IPC_BASE) / ipc!;
    return { periodo, nominal, real, mbps, porMega: real / mbps };
  },
);

export const ULTIMO = SERIE[SERIE.length - 1];
export const HACE_UN_ANIO = SERIE[SERIE.length - 5];
export const PRIMERO = SERIE[0];
/** The same quarter of each year: seasons and yearly raises cancel out. */
export const ANUAL = SERIE.filter((t) =>
  t.periodo.endsWith(PERIODO.slice(4)),
).toReversed();

export const cambio = (ahora: number, antes: number): number =>
  100 * (ahora / antes - 1);

export const COMPARADOR = datos.comparador;
export type Plan = (typeof datos.comparador.planes)[number];
