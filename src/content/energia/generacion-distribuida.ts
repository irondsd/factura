import raw from "./data/generacion-distribuida.json";

// Homes, shops and factories that generate for themselves and feed what is left
// into the grid, under Ley 27.424: the rooftop side of the solar page. Not
// CAMMESA's: these connections are behind a distributor's meter and are in none
// of the atlas's other figures.
//
// By hand, from the table «Trámites por Provincia» of the Secretaría de
// Energía's monthly report: copy the two «Usuarios-Generadores» columns, the
// total, the month and the PDF's address. Use this table only. The report's
// split by kind of user does not add up to the same power.
//
// The law covers every renewable source, so call them «usuarios-generadores»
// and never «techos solares» when giving the number. Provinces that are not in
// the list have no distributor in the national platform; some run a scheme of
// their own, and it is not counted.

export const DISTRIBUIDA = raw;

/** The report rounds each province to a whole kW, so their sum may miss its
 * total by a few. People are not rounded. */
const MARGEN = { usuarios: 0, kw: raw.jurisdicciones.length / 2 };

for (const campo of ["usuarios", "kw"] as const) {
  const suma = raw.jurisdicciones.reduce((s, j) => s + j[campo], 0);
  if (Math.abs(suma - raw.total[campo]) > MARGEN[campo]) {
    throw new Error(
      `generacion-distribuida.json: ${campo} adds up to ${suma}, the report says ${raw.total[campo]}`,
    );
  }
}
