import type { JurisdiccionId } from "@/content/shared/jurisdicciones";
import type { ProvinciaId } from "./provincias";

// The arithmetic of the consumption page. No data here: the calculator is
// client code, and `consumo.ts` would bring all of CAMMESA's file with it.

/** January to December, each month over the average month of the year: 1,2 is
 * 20 % above it. */
export type Indice = readonly number[];

/** What a bill is compared with. */
export type Referencia = {
  id: JurisdiccionId | "pais";
  /** «Chaco». */
  nombre: string;
  /** «en Chaco», «en la Ciudad de Buenos Aires». */
  en: string;
  /** Billed kWh per home and month; null where nobody reported them. */
  kwhMes: number | null;
  /** Null for Tierra del Fuego, which CAMMESA's data leaves out. */
  indice: Indice | null;
};

export type ConsumoProvincia = { id: ProvinciaId; nombre: string } & {
  indice: Indice;
};

/** How many months the bill covers. */
export type Cubre = 1 | 2;

/** Under this, in points, a home is «en el promedio». */
export const MARGEN = 3;

const anterior = (mes: number) => (mes + 11) % 12;

/** What the average home used over the bill's months, `mes` (0 to 11) being the
 * last of them. */
export function esperado(
  kwhMes: number,
  indice: Indice | null,
  mes: number,
  cubre: Cubre,
): number {
  if (!indice) return kwhMes * cubre;
  return kwhMes * (indice[mes] + (cubre === 2 ? indice[anterior(mes)] : 0));
}

/** The bill against the average, in percent: 12 is 12 % more. */
export const diferencia = (kwh: number, promedio: number): number =>
  (kwh / promedio - 1) * 100;

export const MESES_ANIO = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

/** «enero», «diciembre y enero». */
export const periodo = (mes: number, cubre: Cubre): string =>
  cubre === 1
    ? MESES_ANIO[mes]
    : `${MESES_ANIO[anterior(mes)]} y ${MESES_ANIO[mes]}`;
