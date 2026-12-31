#!/usr/bin/env bun
/**
 * Writes `src/content/investigaciones/data/censo-educacion.json`: who was at
 * school, who finished secondary and who had health cover, by department, on
 * the night of the 2022 census.
 *
 * Run: `bun scripts/fetch-censo-educacion.ts [dir]`  (or `bun run data:censo-educacion`)
 * With `dir`, the workbooks are read from there when they are in it.
 *
 * Source: INDEC, Censo 2022, population in private homes. One workbook per
 * jurisdiction, one sheet per department:
 *   Educación, cuadros 1.x   attendance by single age
 *   Educación, cuadros 2.x   level attended by those who attend, by age
 *   Educación, cuadros 3.x   highest level of those who no longer attend
 *   Cobertura de salud, cuadro 1 (one for the country)
 *
 * One-off: a census does not change. It is kept so the figures can be redone.
 *
 * ── Finished secondary ────────────────────────────────────────────────────
 * No cuadro has it. Cuadro 3 leaves out whoever is studying today, and among
 * the adults of 25 or more those are mostly university students: by itself it
 * is seven points short. So it is cuadro 3's «secundario completo» and
 * «polimodal completo», plus everybody whose highest level is a later one, plus
 * those who attend a later one in cuadro 2, over everybody of that age,
 * whoever never went to school included.
 *
 * Trap: INDEC labels two sheets of Buenos Aires «Tres de Febrero»; the small
 * one is Tres Lomas.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import geo from "../src/content/shared/departamentos-geo.json";
import {
  jurisdiccionDe,
  jurisdicciones,
} from "../src/content/shared/jurisdicciones";
import {
  codigoProvincia,
  departamentoDe,
  indiceDepartamentos,
} from "./lib/internet";
import { type Cell, readSheet, sheetNames } from "./lib/xlsx";

const SALIDA = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/content/investigaciones/data/censo-educacion.json",
);
const BASE = "https://www.indec.gob.ar/ftp/cuadros/poblacion";
const DIR = process.argv[2];

/** INDEC's file names, in the order of its cuadros. */
const ARCHIVOS: [string, string][] = [
  ["caba", "02"], ["bsas", "06"], ["catamarca", "10"], ["chaco", "22"],
  ["chubut", "26"], ["cordoba", "14"], ["corrientes", "18"],
  ["entrerios", "30"], ["formosa", "34"], ["jujuy", "38"], ["lapampa", "42"],
  ["larioja", "46"], ["mendoza", "50"], ["misiones", "54"], ["neuquen", "58"],
  ["rionegro", "62"], ["salta", "66"], ["sanjuan", "70"], ["sanluis", "74"],
  ["santacruz", "78"], ["santafe", "82"], ["santiago", "86"], ["tdf", "94"],
  ["tucuman", "90"],
]; // prettier-ignore

async function bajar(archivo: string): Promise<Buffer> {
  const local = DIR && path.join(DIR, archivo);
  if (local && existsSync(local)) return readFileSync(local);
  const res = await fetch(`${BASE}/${archivo}`);
  if (!res.ok) throw new Error(`${archivo} → HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const limpio = (c: Cell | undefined) =>
  String(c ?? "")
    .replace(/\s+/g, " ")
    .trim();
const num = (c: Cell | undefined) => (typeof c === "number" ? c : 0);

type Cuadro = { titulo: string; edades: Map<string, number[]> };

/** Both sexes together: the block that starts at «Total» and ends at the first
 * sex. By age, single («15») or in fives («25-29»). */
function leer(hoja: Cell[][]): Cuadro | null {
  const titulo = hoja
    .slice(0, 4)
    .flatMap((f) => f.map(limpio))
    .find((t) => /^Cuadro \d/.test(t));
  const desde = hoja.findIndex((f) => limpio(f[0]) === "Total");
  if (!titulo || desde < 0) return null;
  const edades = new Map<string, number[]>();
  for (const [i, fila] of hoja.slice(desde).entries()) {
    if (i > 0 && limpio(fila[0])) break;
    const edad = i === 0 ? "total" : limpio(fila[1]);
    if (edad) edades.set(edad, fila.slice(2).map(num));
  }
  return { titulo, edades };
}

async function cuadros(archivo: string): Promise<Cuadro[]> {
  const libro = await bajar(archivo);
  return sheetNames(libro).flatMap((n, h) =>
    n.startsWith("Cuadro") ? (leer(readSheet(libro, h)) ?? []) : [],
  );
}

const GRUPOS = [[4, 4], [5, 5], [6, 11], [12, 14], [15, 17]] as const; // prettier-ignore

/** [people, at school] of an age group. */
const asistencia = (c1: Cuadro, desde: number, hasta: number) => {
  let gente = 0;
  let asisten = 0;
  for (let e = desde; e <= hasta; e++) {
    const f = c1.edades.get(String(e));
    if (!f) throw new Error(`no age ${e} in «${c1.titulo}»`);
    gente += f[0];
    asisten += f[1];
  }
  return [gente, asisten];
};

const quinquenios = (c: Cuadro) =>
  [...c.edades.keys()].filter(
    (k) => /^\d+-\d+$|más/.test(k) && Number.parseInt(k, 10) >= 25,
  );

/** [people, finished secondary] of one five-year group. */
function secundario(c2: Cuadro, c3: Cuadro, edad: string) {
  const v = c3.edades.get(edad)!;
  // Cuadro 2: the levels being attended start at the third number.
  const a = c2.edades.get(edad);
  if (!a) throw new Error(`no ages ${edad} in «${c2.titulo}»`);
  // Sin instrucción, then a total per level, then ignorado.
  const partes = [2, 3, 6, 9, 12, 15, 18, 21, 24].map((i) => v[i] ?? 0);
  // INDEC's own sums are one person off on a row of Tucumán.
  const falta = partes.reduce((s, x) => s + x, 0) - v[1];
  if (Math.abs(falta) > 1 || a[0] !== v[0]) {
    throw new Error(`the parts do not add in «${c3.titulo}», ${edad}`);
  }
  const terminaron = v[11] + v[14] + v[15] + v[18] + v[21];
  return [v[0], terminaron + a[6] + a[7] + a[8]];
}

/** Of 15 to 17, who left school because they had already finished it. */
const egresados = (c3: Cuadro) =>
  ["15", "16", "17"].reduce((s, e) => {
    const v = c3.edades.get(e);
    if (!v) throw new Error(`no age ${e} in «${c3.titulo}»`);
    return s + v[11] + v[14] + v[15] + v[18] + v[21];
  }, 0);

/** [4: people, at school; 5; 6-11; 12-14; 15-17; of them, already finished
 * and not at school; 25+: people, finished] */
const fila = (c1: Cuadro, c2: Cuadro, c3: Cuadro): number[] => [
  ...GRUPOS.flatMap(([d, h]) => asistencia(c1, d, h)),
  egresados(c3),
  ...quinquenios(c3)
    .map((e) => secundario(c2, c3, e))
    .reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]),
];

const indice = indiceDepartamentos(geo.nombres);
const porJurisdiccion: Record<string, number[]> = {};
const porDepartamento: Record<string, number[]> = {};

/** The department of a sheet, from its title. */
function departamento(c: Cuadro, codigo: string): string {
  const nombre =
    codigo === "02"
      ? /Comuna \d+/i.exec(c.titulo)?.[0]
      : /(?:partido|departamento)s? ?(?:de )?(.+?) ?\. ?(?:Total de p|P)oblaci/i.exec(
          c.titulo,
        )?.[1];
  let dep = nombre && departamentoDe(indice, codigo, nombre);
  if (dep === "06840" && c.edades.get("total")![0] < 50_000) dep = "06847";
  if (!dep) throw new Error(`no department in «${c.titulo}»`);
  return dep;
}

const suma = (filas: number[][]) =>
  filas.reduce((s, f) => f.map((v, i) => v + (s[i] ?? 0)), []);

await Promise.all(
  ARCHIVOS.map(async ([archivo, codigo], i) => {
    const [c1, c2, c3] = await Promise.all(
      [1, 2, 3].map((c) =>
        cuadros(`c2022_${archivo}_educacion_c${c}_${i + 1}.xlsx`),
      ),
    );
    const id = jurisdicciones.find((j) => j.indec === codigo)!.id;
    const entera = fila(c1[0], c2[0], c3[0]);
    porJurisdiccion[id] = entera;
    const de = (cs: Cuadro[]) =>
      new Map(cs.slice(1).map((c) => [departamento(c, codigo), c]));
    const [d1, d2, d3] = [c1, c2, c3].map(de);
    if (d1.size !== c1.length - 1 || d1.size !== d2.size || d1.size !== d3.size)
      throw new Error(`${archivo}: a department twice or missing`);
    for (const [dep, c] of d1)
      porDepartamento[dep] = fila(c, d2.get(dep)!, d3.get(dep)!);
    const sumados = suma([...d1.keys()].map((d) => porDepartamento[d]));
    if (sumados.some((v, k) => v !== entera[k]))
      throw new Error(`${archivo}: departments ${sumados}, total ${entera}`);
  }),
);

// ── The country ───────────────────────────────────────────────────────────

const [t1, t2, t3] = await Promise.all(
  [1, 2, 3].map((c) => cuadros(`c2022_tp_educacion_c${c}.xlsx`)),
);
const pais = fila(t1[0], t2[0], t3[0]);
if (suma(Object.values(porJurisdiccion)).some((v, i) => v !== pais[i]))
  throw new Error("the jurisdictions do not add up to the country");

const libroSalud = await bajar("c2022_tp_salud_c1.xlsx");
const hojaSalud = readSheet(
  libroSalud,
  sheetNames(libroSalud).findIndex((n) => /N°1$/.test(n)),
);
/** [people, with none of the three kinds of cover]. By name: the sheet has the
 * codes of Tucumán and Tierra del Fuego the wrong way round. */
const salud: Record<string, number[]> = {};
for (const f of hojaSalud) {
  const n = f.findIndex((c) => typeof c === "number" && c > 1000);
  if (n < 0) continue;
  const nombre = limpio(f.slice(0, n).findLast((c) => limpio(c)));
  const cifras = [num(f[n]), num(f[n + 3])];
  if (nombre === "Total") salud.pais = cifras;
  else if (!/Partidos/i.test(nombre))
    salud[jurisdiccionDe(codigoProvincia(nombre)).id] = cifras;
}
const saludSuma = suma(jurisdicciones.map((j) => salud[j.id]));
if (saludSuma.some((v, i) => v !== salud.pais[i]))
  throw new Error(`health: ${saludSuma}, total ${salud.pais}`);

const cuerpo = JSON.stringify(
  {
    id: "censo-educacion",
    generatedBy: "scripts/fetch-censo-educacion.ts",
    fetched: new Date().toISOString().slice(0, 10),
    // [age, people, at school]
    edades: Array.from({ length: 22 }, (_, i) => i + 3).map((e) => [
      e,
      ...asistencia(t1[0], e, e),
    ]),
    // [ages, people, finished secondary]
    adultos: quinquenios(t3[0]).map((e) => [e, ...secundario(t2[0], t3[0], e)]),
    salud,
    jurisdicciones: porJurisdiccion,
    departamentos: Object.fromEntries(
      Object.entries(porDepartamento).sort(([a], [b]) => a.localeCompare(b)),
    ),
  },
  null,
  2,
).replace(
  /\[\s+([^[\]{}]*?)\s+\]/g,
  (_, inner: string) => `[${inner.replace(/\s*\n\s*/g, " ")}]`,
);
writeFileSync(SALIDA, `${cuerpo}\n`);
console.log(
  `${Object.keys(porJurisdiccion).length} jurisdictions, ${Object.keys(porDepartamento).length} departments`,
);
