#!/usr/bin/env bun
/**
 * Writes `src/content/investigaciones/data/idh.json`: the Human Development
 * Index of Argentina and its neighbours, 1990 to today, with what it is made
 * of.
 *
 * Run: `bun scripts/fetch-idh.ts [file.csv]`   (or `bun run data:idh`)
 *
 * Source: UNDP, Human Development Report, «complete time series». CC BY 3.0
 * IGO. Once a year: change `INFORME` and `HASTA` when a new report is out, and
 * never append to the old series. Each report recomputes every past year, so a
 * value from one edition cannot sit beside a value from another.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const INFORME = 2026;
const DESDE = 1990;
const HASTA = 2025;
const URL_CSV = `https://hdr.undp.org/sites/default/files/${INFORME}_HDR/HDR${INFORME % 100}_Composite_indices_complete_time_series.csv`;
const SALIDA = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/content/investigaciones/data/idh.json",
);

const PAISES: Record<string, string> = {
  ARG: "Argentina", BOL: "Bolivia", BRA: "Brasil", CHL: "Chile",
  COL: "Colombia", ECU: "Ecuador", GUY: "Guyana", MEX: "México",
  PRY: "Paraguay", PER: "Perú", SUR: "Surinam", URY: "Uruguay",
  VEN: "Venezuela",
}; // prettier-ignore

async function leer(): Promise<string> {
  // Latin-1: a country outside the list has an accent.
  if (process.argv[2]) return readFileSync(process.argv[2], "latin1");
  const res = await fetch(URL_CSV);
  if (!res.ok) throw new Error(`${URL_CSV} → HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer()).toString("latin1");
}

/** Names carry commas inside quotes. */
const celdas = (linea: string) =>
  [...linea.matchAll(/("([^"]*)"|[^,]*)(?:,|$)/g)].map((m) => m[2] ?? m[1]);

const [cabeza, ...lineas] = (await leer()).trim().split(/\r?\n/).map(celdas);
const col = new Map(cabeza.map((c, i) => [c.replace(/^\W+/, ""), i]));
const de = (fila: string[], nombre: string, decimales: number): number => {
  const i = col.get(nombre);
  const v = i === undefined ? Number.NaN : Number(fila[i] || Number.NaN);
  if (!Number.isFinite(v)) throw new Error(`${fila[1]}: no ${nombre}`);
  return Number(v.toFixed(decimales));
};

const anios = Array.from({ length: HASTA - DESDE + 1 }, (_, i) => DESDE + i);
const paises = Object.entries(PAISES).map(([id, nombre]) => {
  const fila = lineas.find((f) => f[0] === id);
  if (!fila) throw new Error(`no row for ${nombre}`);
  return {
    id,
    nombre,
    idh: de(fila, `hdi_${HASTA}`, 3),
    puesto: de(fila, `hdi_rank_${HASTA}`, 0),
    vida: de(fila, `le_${HASTA}`, 1),
    esperados: de(fila, `eys_${HASTA}`, 1),
    promedio: de(fila, `mys_${HASTA}`, 1),
    ingreso: de(fila, `gnipc_${HASTA}`, 0),
    ajustado: fila[col.get(`ihdi_${HASTA}`)!]
      ? de(fila, `ihdi_${HASTA}`, 3)
      : null,
  };
});
const serie = (id: string) => {
  const fila = lineas.find((f) => f[0] === id)!;
  return anios.map((a) => de(fila, `hdi_${a}`, 3));
};
const arg = lineas.find((f) => f[0] === "ARG")!;

const cuerpo = JSON.stringify(
  {
    id: "idh",
    generatedBy: "scripts/fetch-idh.ts",
    source: URL_CSV,
    license: "CC BY 3.0 IGO",
    fetched: new Date().toISOString().slice(0, 10),
    informe: INFORME,
    desde: DESDE,
    hasta: HASTA,
    // Countries with a rank; the regions come after them without one.
    puestos: lineas.filter((f) => Number(f[col.get(`hdi_rank_${HASTA}`)!]) > 0)
      .length,
    paises,
    series: Object.fromEntries(
      ["ARG", "BRA", "CHL", "URY"].map((id) => [id, serie(id)]),
    ),
    // [life expectancy, expected years, mean years, income] of Argentina
    argentina: anios.map((a) => [
      de(arg, `le_${a}`, 1),
      de(arg, `eys_${a}`, 1),
      de(arg, `mys_${a}`, 1),
      de(arg, `gnipc_${a}`, 0),
    ]),
  },
  null,
  2,
).replace(
  /\[\s+([^[\]{}]*?)\s+\]/g,
  (_, inner: string) => `[${inner.replace(/\s*\n\s*/g, " ")}]`,
);
writeFileSync(SALIDA, `${cuerpo}\n`);
console.log(`${paises.length} countries, ${DESDE} to ${HASTA}`);
