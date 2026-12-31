// Numbers as the figures print them. Shared by the server figures and the client
// ones, so a chart and the table under it round alike.

const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const cuenta = (v: number): string => entero.format(v);
export const conDecimal = (v: number): string => decimal.format(v);
export const pct = (v: number | null): string =>
  v === null ? "Sin dato" : `${decimal.format(v)} %`;
export const pesos = (v: number): string => `$ ${entero.format(v)}`;
export const mbps = (v: number): string => `${entero.format(v)} Mbps`;
export const millones = (v: number): string => `${decimal.format(v / 1e6)} M`;

/** A change, with its sign: a real minus, not a hyphen. */
export const cambioPct = (v: number): string =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${decimal.format(Math.abs(v))} %`;

const milesimas = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

/** A human development index: three decimals, as UNDP prints it. */
export const indice = (v: number | null): string =>
  v === null ? "Sin dato" : milesimas.format(v);
