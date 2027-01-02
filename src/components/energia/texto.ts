import type { Combustible } from "@/content/energia/emision";
import type { Termica } from "@/content/energia/fuentes";

/** For comparing what a reader typed with a name: no accents, no capitals. On
 * its own because the server writes the names and the browser reads them. */
export const sinAcentos = (texto: string): string =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");

/** The kinds of thermal machine, and what they burn, as the thermal page prints
 * them. The map has its own copy in the dictionary, in two languages. */
export const TECNOLOGIA_NOMBRE: Record<Termica, string> = {
  cc: "Ciclo combinado",
  tg: "Turbina a gas",
  tv: "Turbovapor",
  di: "Motor diésel",
};
export const COMBUSTIBLE_NOMBRE: Record<Combustible, string> = {
  gas: "Gas natural",
  gasoil: "Gasoil",
  fueloil: "Fuel oil",
  carbon: "Carbón",
};
