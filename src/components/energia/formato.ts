import type { Locale } from "@/i18n/config";

// Every number the atlas prints, in the two languages it is printed in. One
// place, so «71,1 TWh» in the table is «71,1 TWh» in the profile. The space
// before a unit does not break: «4» at the end of a line is not a percentage.

const NBSP = "\u00a0";

const tag = (locale: Locale) => (locale === "en" ? "en-US" : "es-AR");

export const numero = (v: number, locale: Locale, decimales = 0): string =>
  v.toLocaleString(tag(locale), {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });

/** MWh → "1.234 GWh"; one decimal under ten, where the integer hides half of
 * it. */
export const gwh = (mwh: number, locale: Locale): string => {
  const v = mwh / 1000;
  return `${numero(v, locale, v > 0 && v < 10 ? 1 : 0)}${NBSP}GWh`;
};

/** MWh → "71,1 TWh". For national and yearly figures. */
export const twh = (mwh: number, locale: Locale, decimales = 1): string =>
  `${numero(mwh / 1e6, locale, decimales)}${NBSP}TWh`;

export const pct = (v: number, locale: Locale, decimales = 0): string =>
  `${numero(v, locale, decimales)}${locale === "en" ? "%" : `${NBSP}%`}`;

export const mw = (v: number, locale: Locale): string =>
  `${numero(v, locale, v < 10 && !Number.isInteger(v) ? 1 : 0)}${NBSP}MW`;

const fecha = (mes: string) => new Date(`${mes}-15T12:00:00Z`);

/** "2026-11" → "noviembre de 2026" / "November 2026". */
export const mesLargo = (mes: string, locale: Locale): string =>
  fecha(mes).toLocaleDateString(tag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** "2026-11" → "nov 2026" / "Nov 2026". */
export const mesCorto = (mes: string, locale: Locale): string => {
  const nombre = fecha(mes)
    .toLocaleDateString(tag(locale), { month: "short", timeZone: "UTC" })
    .replace(".", "");
  return `${nombre} ${mes.slice(0, 4)}`;
};

/** "2026-12-25" → "25 de diciembre de 2026" / "December 25, 2026". */
export const diaLargo = (dia: string, locale: Locale): string =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString(tag(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
