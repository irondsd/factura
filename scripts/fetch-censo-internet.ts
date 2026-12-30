#!/usr/bin/env bun
/**
 * Writes `src/content/investigaciones/data/censo-internet.json`: how the homes
 * of each department reached the internet on the night of the 2022 census.
 *
 * Run: `bun scripts/fetch-censo-internet.ts`   (or `bun run data:censo-internet`)
 *
 * Source: INDEC, Censo 2022, cuadros 7.x («Total de hogares por tenencia de
 * internet en la vivienda, según tenencia de celular con internet»), one
 * workbook per jurisdiction and one sheet per department.
 *
 * One-off: a census does not change. It is kept so the figures can be redone.
 *
 * Trap: INDEC labels two sheets of Buenos Aires «Tres de Febrero». The one of
 * 3.539 homes is Tres Lomas; the order of the cuadros gives it away.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import geo from "../src/content/shared/departamentos-geo.json";
import { jurisdicciones } from "../src/content/shared/jurisdicciones";
import { departamentoDe, indiceDepartamentos } from "./lib/internet";
import { type Cell, readSheet, sheetNames } from "./lib/xlsx";

const SALIDA = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/content/investigaciones/data/censo-internet.json",
);
const BASE = "https://www.indec.gob.ar/ftp/cuadros/poblacion";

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

/** [homes, with internet at home, only on the phone, with neither] */
type Fila = [number, number, number, number];

const limpio = (c: Cell) =>
  String(c ?? "")
    .replace(/\s+/g, " ")
    .trim();

function leer(hoja: Cell[][]): { titulo: string; fila: Fila } | null {
  const filas = hoja.map((f) => f.filter((c) => c !== null && c !== ""));
  const titulo = filas
    .map((f) => limpio(f[0]))
    .find((t) => t.startsWith("Cuadro 7."));
  const de = (etiqueta: string) =>
    filas
      .find(
        (f) =>
          limpio(f[0]) === etiqueta &&
          f.length >= 8 &&
          typeof f[1] === "number",
      )
      ?.slice(1)
      .map((c) => (typeof c === "number" ? c : 0));
  const total = de("Total");
  if (!titulo || !total) return null;
  return {
    titulo,
    fila: [
      total[0],
      total[1],
      de("Tiene celular con internet")?.[4] ?? 0,
      de("No tiene celular con internet")?.[4] ?? 0,
    ],
  };
}

const indice = indiceDepartamentos(geo.nombres);
const porJurisdiccion: Record<string, Fila> = {};
const porDepartamento: Record<string, Fila> = {};

for (const [i, [archivo, codigo]] of ARCHIVOS.entries()) {
  const url = `${BASE}/c2022_${archivo}_hogares_c7_${i + 1}.xlsx`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  const libro = Buffer.from(await res.arrayBuffer());
  const cuadros = sheetNames(libro).flatMap(
    (_, h) => leer(readSheet(libro, h)) ?? [],
  );
  const id = jurisdicciones.find((j) => j.indec === codigo)!.id;
  const [provincia, ...resto] = cuadros;
  porJurisdiccion[id] = provincia.fila;
  for (const { titulo, fila } of resto) {
    const nombre =
      codigo === "02"
        ? /Comuna \d+/.exec(titulo)?.[0]
        : /(?:Partido|Departamento) (?:de )?(.+?)\. ?Total de hogares/i.exec(
            titulo,
          )?.[1];
    let dep = nombre && departamentoDe(indice, codigo, nombre);
    if (dep === "06840" && fila[0] < 10_000) dep = "06847";
    if (!dep) throw new Error(`no department in «${titulo}»`);
    if (porDepartamento[dep]) throw new Error(`${dep} twice: «${titulo}»`);
    porDepartamento[dep] = fila;
  }
  const suma = resto.reduce((s, r) => s + r.fila[0], 0);
  if (suma !== provincia.fila[0]) {
    throw new Error(
      `${archivo}: departments ${suma}, total ${provincia.fila[0]}`,
    );
  }
  if (fila4(provincia.fila))
    throw new Error(`${archivo}: the parts do not add`);
}
function fila4([t, ...partes]: Fila) {
  return partes.reduce((a, b) => a + b, 0) !== t;
}

const cuerpo = JSON.stringify(
  {
    id: "censo-internet",
    generatedBy: "scripts/fetch-censo-internet.ts",
    fetched: new Date().toISOString().slice(0, 10),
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
