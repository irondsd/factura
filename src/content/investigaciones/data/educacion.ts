import "server-only";
import {
  jurisdicciones,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import alfabetismo from "./alfabetismo-2010.json";
import aprender from "./aprender.json";
import censoInternet from "./censo-internet.json";
import censo from "./censo-educacion.json";
import escuela from "./escuela.json";

// What /investigaciones/mapa-de-la-educacion-argentina knows.
//
// ── Four sources that measure different things ────────────────────────────
// The census asked every home, on one night of 2022, who goes to school. The
// Secretaría de Educación counts the pupils enrolled, and its dropout rate is
// of those who were in a school the year before: it does not see whoever had
// already left. Aprender is a test, of those who were there that day. Literacy
// is from the census of 2010, the last one that asked.
//
// ── Refreshing ────────────────────────────────────────────────────────────
// `escuela.json`: `scripts/fetch-escuela.ts`, once a year.
//
// `aprender.json` is copied by hand from tables 1.a and 1.b of «Aprender 2025:
// resultados para la primaria argentina» (Argentinos por la Educación, on the
// Secretaría's results). Sixth grade, satisfactory or advanced. A `null` is a
// province whose results were not published because too few pupils sat it.
//
// `alfabetismo-2010.json` is copied by hand from INDEC's counts in cuadro 1 of
// Informe de resultados 632 of the City's statistics office: people of ten or
// more, literate, illiterate. The rates printed in that cuadro divide by the
// literate; here they are of everybody, which is what INDEC publishes.

/** [4: people, at school; 5; 6-11; 12-14; 15-17; of them, already finished
 * and not at school; 25+: people, finished secondary] */
export type Censo = readonly number[];
type Lugar = JurisdiccionId | "pais";

const departamentos = censo.departamentos as Record<string, number[]>;
const porJurisdiccion = censo.jurisdicciones as Record<
  JurisdiccionId,
  number[]
>;
const sumar = (filas: readonly (readonly number[])[]): number[] =>
  filas.reduce<number[]>((s, f) => f.map((v, i) => v + (s[i] ?? 0)), []);

export const PAIS: Censo = sumar(Object.values(porJurisdiccion));
/** For the search: every jurisdiction's row and the country's, as they are. */
export const FILAS_REFERENCIA: Record<string, Censo> = {
  pais: PAIS,
  ...porJurisdiccion,
};

const parte = (a: number, de: number) => (100 * a) / de;
/** Of 15 to 17, neither at school nor finished with it. */
const fuera = (c: Censo) => parte(c[8] - c[9] - c[10], c[8]);
const adultos = (c: Censo) => parte(c[12], c[11]);
const cadaLugar = (de: (c: Censo) => number) =>
  Object.fromEntries(
    Object.entries(FILAS_REFERENCIA).map(([id, c]) => [id, de(c)]),
  ) as Record<Lugar, number>;
export const FUERA = cadaLugar(fuera);
export const ADULTOS = cadaLugar(adultos);
export const FUERA_CUENTA = PAIS[8] - PAIS[9] - PAIS[10];

/** From four, when school becomes compulsory, to seventeen. */
export const NO_ASISTEN = [0, 2, 4, 6, 8].reduce(
  (s, i) => s + PAIS[i] - PAIS[i + 1],
  0,
);
export const EDADES = (censo.edades as [number, number, number][])
  .filter(([edad]) => edad <= 18)
  .map(([edad, personas, asisten]) => ({
    edad,
    personas,
    asisten: parte(asisten, personas),
    faltan: personas - asisten,
  }));

/** The generations, youngest first. The last three groups are one: together
 * they are fewer than any other. */
export const GENERACIONES = (() => {
  const filas = censo.adultos as [string, number, number][];
  const mayores = filas.filter(([g]) => Number.parseInt(g, 10) >= 80);
  const [personas, terminaron] = sumar(mayores.map(([, a, b]) => [a, b]));
  return [
    ...filas.filter(([g]) => Number.parseInt(g, 10) < 80),
    ["80 o más", personas, terminaron] as const,
  ].map(([edades, p, t]) => ({
    edades: String(edades).replace("-", " a "),
    secundario: parte(t, p),
  }));
})();

// ── The departments ───────────────────────────────────────────────────────

const redondo = (v: number) => Number(v.toFixed(1));
/** Under this many people of the age, two or three of them move the
 * percentage by several points. */
export const MINIMO_EDAD = 50;
const siAlcanza = (v: number, personas: number) =>
  personas >= MINIMO_EDAD ? redondo(v) : null;

/** For the map, all four the same way round, so that darker is always worse:
 * [15 to 17 out of school, adults without secondary, 6 to 14 not at school,
 * age 4 not at school], then the people each is of. */
export const MAPA: Record<string, (number | null)[]> = Object.fromEntries(
  Object.entries(departamentos).map(([id, c]) => {
    const chicos = c[4] + c[6];
    return [
      id,
      [
        siAlcanza(fuera(c), c[8]),
        siAlcanza(100 - adultos(c), c[11]),
        siAlcanza(100 - parte(c[5] + c[7], chicos), chicos),
        siAlcanza(100 - parte(c[1], c[0]), c[0]),
        c[8],
        c[11],
        chicos,
        c[0],
      ],
    ];
  }),
);

export const DEPARTAMENTOS_TOTAL = Object.keys(departamentos).length;
export const DEPARTAMENTOS_UNO_DE_CADA_DIEZ = Object.values(
  departamentos,
).filter((c) => c[8] >= MINIMO_EDAD && fuera(c) >= 10).length;

const hogares = censoInternet.departamentos as Record<string, number[]>;
export const TRAMOS = [
  { desde: 0, hasta: 35, nombre: "Menos del 35 %" },
  { desde: 35, hasta: 45, nombre: "Del 35 % al 45 %" },
  { desde: 45, hasta: 55, nombre: "Del 45 % al 55 %" },
  { desde: 55, hasta: 101, nombre: "55 % o más" },
] as const;

/** The departments grouped by how many of their adults finished secondary.
 * Added up, not averaged, so that one of 300 homes does not weigh as much as La
 * Matanza. */
export const CRUCE = TRAMOS.map((t) => {
  const dentro = Object.entries(departamentos).filter(([, c]) => {
    const v = adultos(c);
    return v >= t.desde && v < t.hasta;
  });
  const c = sumar(dentro.map(([, f]) => f));
  const h = sumar(dentro.map(([id]) => hogares[id]));
  return {
    ...t,
    departamentos: dentro.length,
    fuera: fuera(c),
    sinSala4: 100 - parte(c[1], c[0]),
    sinInternet: 100 - parte(h[1], h[0]),
  };
});

// ── The school system ─────────────────────────────────────────────────────

type Serie = { periodos: string[]; filas: Record<Lugar, number[]> };
const abandono = escuela.abandono as Serie;
const sobreedad = escuela.sobreedad as Serie;
export const ABANDONO_PERIODO = abandono.periodos[abandono.periodos.length - 1];
export const SOBREEDAD_ANIO = sobreedad.periodos[sobreedad.periodos.length - 1];

/** One row per school year, for the chart. A dropout rate is of a pair of
 * years, «2023-2024», and goes under the first: the year they were enrolled. */
export const SERIE_ESCUELA = sobreedad.periodos.map((anio, i) => ({
  anio,
  abandono: Object.fromEntries(
    Object.entries(abandono.filas).map(([id, f]) => [id, f[i] ?? null]),
  ) as Record<Lugar, number | null>,
  sobreedad: Object.fromEntries(
    Object.entries(sobreedad.filas).map(([id, f]) => [id, f[i]]),
  ) as Record<Lugar, number>,
}));
if (abandono.periodos.some((p, i) => !p.startsWith(sobreedad.periodos[i])))
  throw new Error("the dropout and overage years do not match");

export const APRENDER_ANIOS = aprender.anios;
export const APRENDER_ULTIMO = aprender.anios[aprender.anios.length - 1];
const lengua = aprender.lengua as Record<Lugar, (number | null)[]>;
const matematica = aprender.matematica as Record<Lugar, (number | null)[]>;

const analfabetismo = alfabetismo.filas as Record<Lugar, number[]>;
export const ANALFABETISMO_PAIS = parte(
  analfabetismo.pais[2],
  analfabetismo.pais[0],
);
export const ANALFABETOS = analfabetismo.pais[2];

const deLugar = (id: Lugar) => ({
  abandono: abandono.filas[id].at(-1)!,
  sobreedad: sobreedad.filas[id].at(-1)!,
  lengua: lengua[id].at(-1)!,
  matematica: matematica[id].at(-1)!,
});
export const ESCUELA_PAIS = deLugar("pais");
export const PROVINCIAS = jurisdicciones.map((j) => ({
  id: j.id,
  nombre: j.nombre,
  nombreCorto: j.corto ?? j.nombre,
  ...(deLugar(j.id) as Omit<
    ReturnType<typeof deLugar>,
    "lengua" | "matematica"
  > & {
    lengua: number | null;
    matematica: number | null;
  }),
  analfabetismo: parte(analfabetismo[j.id][2], analfabetismo[j.id][0]),
  analfabetos: analfabetismo[j.id][2],
}));
export type ProvinciaEscuela = (typeof PROVINCIAS)[number];
