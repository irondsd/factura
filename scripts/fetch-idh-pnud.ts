#!/usr/bin/env bun
/**
 * Writes `src/content/investigaciones/data/idh-pnud.json`: UNDP Argentina's
 * own human development index, by province (1996 to 2024) and by department
 * (2010 and 2022).
 *
 * Run: `bun scripts/fetch-idh-pnud.ts [dir]`   (or `bun run data:idh-pnud`)
 *
 * Source: the data repository behind UNDP Argentina's «Mapa del Desarrollo
 * Humano 2026».
 *
 * ── This file may have to go ──────────────────────────────────────────────
 * Unlike the world index, which is CC BY, these figures are «todos los derechos
 * reservados», and UNDP's site terms do not allow redistribution. They are used
 * with credit while permission is asked for. If the answer is no, delete:
 * this script, `idh-pnud.json`, `idh-pnud.ts`, `IdhPnudFiguras.tsx`, the three
 * `IdhPnud*` names in the component manifest and in `ci-fixtures.ts`, their
 * lines in `educacion.test.ts`, `data:idh-pnud` in package.json and
 * .prettierignore, the paragraph in AUTHORING.md, and, before the deploy, those
 * tags and the sections around them in the article. Nothing else reads them.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import geo from "../src/content/shared/departamentos-geo.json";
import { jurisdiccionDe } from "../src/content/shared/jurisdicciones";
import { leerCsv } from "./lib/internet";

const BASE =
  "https://raw.githubusercontent.com/UNDP-Data/dv-arg-hdi-data-explorer-data-repository/refs/heads/main";
const SALIDA = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/content/investigaciones/data/idh-pnud.json",
);
const DIR = process.argv[2];

async function csv(archivo: string) {
  if (DIR) return leerCsv(readFileSync(path.join(DIR, archivo), "utf8"));
  const res = await fetch(`${BASE}/${archivo}`);
  if (!res.ok) throw new Error(`${archivo} → HTTP ${res.status}`);
  return leerCsv(await res.text());
}

/** Three decimals, as the reports print them. An empty cell is a place UNDP
 * does not compute: Río Negro before 2006 and departments under 10.000
 * people. */
const indice = (t: string): number | null => {
  if (t === "") return null;
  const v = Number(t);
  if (!(v > 0 && v <= 1)) throw new Error(`not an index: «${t}»`);
  return Number(v.toFixed(3));
};

const provincias = await csv("provincesData.csv");
const departamentos = await csv("departmentsData.csv");
const anios = [...new Set(provincias.map((f) => Number(f.year)))].sort();
const ultimo = String(anios[anios.length - 1]);

const historia: Record<string, (number | null)[]> = {};
const detalle: Record<string, (number | null)[]> = {};
for (const f of provincias) {
  const { id } = jurisdiccionDe(f.cod_jurisdic.padStart(2, "0"));
  (historia[id] ??= anios.map(() => null))[anios.indexOf(Number(f.year))] =
    indice(f.idhp);
  if (f.year === ultimo)
    detalle[id] = [f.idhp, f.idx_s, f.idx_edu, f.idx_estvida].map(indice);
}

const nombres = geo.nombres as Record<string, string>;
const mapa: Record<string, (number | null)[]> = {};
for (const f of departamentos.filter((f) => f.year === "2022")) {
  const id = f.cod_dpto.padStart(5, "0");
  if (!nombres[id]) throw new Error(`no department ${id} (${f.departamento})`);
  mapa[id] = [
    ...[f.idh_dep, f.idx_s, f.idx_educ, f.idx_estvida].map(indice),
    Math.round(Number(f.pob)),
  ];
}
if (Object.keys(historia).length !== 24) throw new Error("not 24 provinces");

const cuerpo = JSON.stringify(
  {
    id: "idh-pnud",
    generatedBy: "scripts/fetch-idh-pnud.ts",
    source:
      "https://github.com/UNDP-Data/dv-arg-hdi-data-explorer-data-repository",
    license: "All rights reserved, UNDP Argentina",
    fetched: new Date().toISOString().slice(0, 10),
    anios,
    historia,
    // [index, health, education, standard of living] of the last year
    detalle,
    // the same of 2022, then the people
    departamentos: Object.fromEntries(
      Object.entries(mapa).sort(([a], [b]) => a.localeCompare(b)),
    ),
  },
  null,
  2,
).replace(
  /\[\s+([^[\]{}]*?)\s+\]/g,
  (_, inner: string) => `[${inner.replace(/\s*\n\s*/g, " ")}]`,
);
writeFileSync(SALIDA, `${cuerpo}\n`);
console.log(`${Object.keys(mapa).length} departments, ${anios.join(", ")}`);
