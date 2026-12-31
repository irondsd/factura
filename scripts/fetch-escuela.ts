#!/usr/bin/env bun
/**
 * Writes `src/content/investigaciones/data/escuela.json`: secondary pupils who
 * drop out from one year to the next, and those behind for their age, by
 * jurisdiction since 2012.
 *
 * Run: `bun scripts/fetch-escuela.ts <abandono.xlsx> <sobreedad.xlsx>`
 *
 * Source: Secretaría de Educación, «Indicadores educativos»
 * (argentina.gob.ar/educacion/evaluacion-e-informacion-educativa/indicadores).
 * They come as `.rar` files with one workbook inside, so unpack them by hand:
 * «Tasa de Abandono Interanual 2024-2012 según división político-territorial»
 * and «Tasa de Sobreedad 2024-2012…». Once a year. Every workbook brings all
 * the years, and the «estructura nacional homogénea» one is another series
 * that must not be mixed with this one.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { jurisdiccionDe } from "../src/content/shared/jurisdicciones";
import { codigoProvincia } from "./lib/internet";
import { type Cell, readSheet, sheetNames } from "./lib/xlsx";

const SALIDA = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/content/investigaciones/data/escuela.json",
);
const [ABANDONO, SOBREEDAD] = process.argv.slice(2);
if (!ABANDONO || !SOBREEDAD)
  throw new Error("usage: fetch-escuela.ts <abandono.xlsx> <sobreedad.xlsx>");

const texto = (c: Cell | undefined) =>
  String(c ?? "")
    .replace(/\s+/g, " ")
    .trim();

/** The secondary total of each jurisdiction, by sheet. */
function leer(archivo: string): Record<string, Record<string, number>> {
  const libro = readFileSync(archivo);
  const porHoja: Record<string, Record<string, number>> = {};
  for (const [h, nombre] of sheetNames(libro).entries()) {
    if (!/^\d{4}/.test(nombre)) continue;
    const hoja = readSheet(libro, h);
    // The header has a «Total» for primary and another for secondary.
    const cabeza = hoja.find(
      (f) => f.filter((c) => texto(c) === "Total").length === 2,
    );
    if (!cabeza) throw new Error(`${nombre}: no header`);
    const col = cabeza.findLastIndex((c) => texto(c) === "Total");
    const filas: Record<string, number> = {};
    for (const f of hoja) {
      const v = f[col];
      if (typeof v !== "number") continue;
      const quien = texto(f.find((c) => texto(c)));
      // The province of Buenos Aires also comes in two halves.
      if (/^(conurbano|resto)/i.test(quien)) continue;
      const id = /^total/i.test(quien)
        ? "pais"
        : jurisdiccionDe(codigoProvincia(quien)).id;
      if (filas[id] !== undefined) throw new Error(`${nombre}: ${id} twice`);
      filas[id] = Number(v.toFixed(1));
    }
    if (Object.keys(filas).length !== 25)
      throw new Error(`${nombre}: ${Object.keys(filas).length} rows`);
    porHoja[nombre.trim()] = filas;
  }
  return Object.fromEntries(
    Object.entries(porHoja).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/** One row per jurisdiction, one number per year. */
function serie(porHoja: Record<string, Record<string, number>>) {
  const periodos = Object.keys(porHoja);
  return {
    periodos,
    filas: Object.fromEntries(
      Object.keys(porHoja[periodos[0]]).map((id) => [
        id,
        periodos.map((p) => porHoja[p][id]),
      ]),
    ),
  };
}

const cuerpo = JSON.stringify(
  {
    id: "escuela",
    generatedBy: "scripts/fetch-escuela.ts",
    fetched: new Date().toISOString().slice(0, 10),
    abandono: serie(leer(ABANDONO)),
    sobreedad: serie(leer(SOBREEDAD)),
  },
  null,
  2,
).replace(
  /\[\s+([^[\]{}]*?)\s+\]/g,
  (_, inner: string) => `[${inner.replace(/\s*\n\s*/g, " ")}]`,
);
writeFileSync(SALIDA, `${cuerpo}\n`);
console.log("ok");
