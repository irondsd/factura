#!/usr/bin/env bun
/**
 * Writes `src/content/energia/data/consumo-residencial.json`: the electricity
 * billed to homes and the residential users it was billed to, by jurisdiction.
 *
 * Run: `bun scripts/fetch-consumo-residencial.ts <dir>`, where `<dir>` holds
 * `C3.RESUMEN_2016.xlsx`, `C3.EDENOR_2016.xlsx` and `C3.EDESUR_2016.xlsx`.
 *
 * Source: Secretaría de Energía, «Informe Estadístico del Sector Eléctrico
 * 2016» (datos.energia.gob.ar/dataset/anuarios-de-energia-electrica), chapter
 * 3. It is a zip of workbooks; unpack it by hand. It is the last edition that
 * gives every province: the 2022 one stops at regions. Nothing to refresh until
 * the Secretaría publishes another with provinces.
 *
 * The report splits Buenos Aires by distributor, and two of those cross into
 * the City, so the City is taken out of their own workbooks.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { jurisdiccionDe } from "../src/content/shared/jurisdicciones";
import { codigoProvincia } from "./lib/internet";
import { type Cell, readSheet } from "./lib/xlsx";

const SALIDA = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/content/energia/data/consumo-residencial.json",
);
const DIR = process.argv[2];
if (!DIR) throw new Error("usage: fetch-consumo-residencial.ts <dir>");

/** Their distributor did not answer that year and the report filled the gap
 * with an estimate of both the energy and the number of users (chapter 3). */
const ESTIMADAS = ["corrientes", "formosa"];

const texto = (c: Cell | undefined) => String(c ?? "").trim();
const redondo = (v: number) => Math.round(v * 100) / 100;

type Renglon = { rotulo: string; area: string; valor: number };

/** The residential column of a sheet, with the name each row starts with and
 * the area it sits under. Hoja 0 is MWh, hoja 1 is users. */
function residencial(archivo: string, hoja: number): Renglon[] {
  const filas = readSheet(readFileSync(path.join(DIR, archivo)), hoja);
  const inicio = filas.findIndex((f) =>
    f.some((c) => texto(c) === "Residencial"),
  );
  if (inicio < 0) throw new Error(`${archivo}: no header`);
  const col = filas[inicio].findIndex((c) => texto(c) === "Residencial");
  let area = "";
  return filas.slice(inicio + 1).flatMap((f) => {
    const rotulo = texto(f.find((c) => typeof c === "string" && c.trim()));
    if (rotulo && !/^total/i.test(rotulo)) area = rotulo;
    const valor = f[col];
    return typeof valor === "number" ? [{ rotulo, area, valor }] : [];
  });
}

function leer(hoja: number): Record<string, number> {
  const ciudad = ["EDENOR", "EDESUR"].reduce((s, d) => {
    // The first row under that name is its total; its parts come after.
    const fila = residencial(`C3.${d}_2016.xlsx`, hoja).find(
      ({ rotulo }) => rotulo === "Capital Federal",
    );
    if (!fila) throw new Error(`${d}: no City row`);
    return s + fila.valor;
  }, 0);
  const sale: Record<string, number> = {
    "buenos-aires": -ciudad,
    caba: ciudad,
  };
  for (const { rotulo, area, valor } of residencial(
    "C3.RESUMEN_2016.xlsx",
    hoja,
  )) {
    if (!/^total general/i.test(rotulo)) continue;
    if (area === "ARGENTINA") sale.pais = valor;
    else if (area.startsWith("AREA ")) sale["buenos-aires"] += valor;
    else sale[jurisdiccionDe(codigoProvincia(area)).id] = valor;
  }
  const suma = Object.entries(sale).reduce(
    (s, [id, v]) => (id === "pais" ? s : s + v),
    0,
  );
  if (Object.keys(sale).length !== 25 || Math.abs(suma - sale.pais) > 1) {
    throw new Error(`the provinces add up to ${suma}, not ${sale.pais}`);
  }
  return sale;
}

const mwh = leer(0);
const usuarios = leer(1);
const fila = (id: string) =>
  `{ "mwh": ${redondo(mwh[id])}, "usuarios": ${usuarios[id]}${ESTIMADAS.includes(id) ? ', "estimado": true' : ""} }`;

writeFileSync(
  SALIDA,
  `{
  "anio": 2016,
  "pais": ${fila("pais")},
  "jurisdicciones": {
${Object.keys(mwh)
  .filter((id) => id !== "pais")
  .sort()
  .map((id) => `    "${id}": ${fila(id)}`)
  .join(",\n")}
  }
}
`,
);
