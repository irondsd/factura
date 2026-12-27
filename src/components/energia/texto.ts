/** For comparing what a reader typed with a name: no accents, no capitals. On
 * its own because the server writes the names and the browser reads them. */
export const sinAcentos = (texto: string): string =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
