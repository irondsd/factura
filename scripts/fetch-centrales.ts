#!/usr/bin/env bun
/**
 * Rebuilds src/content/energia/data/centrales.json — where every power plant
 * in the country is, from the Secretaría de Energía registry.
 *
 * Run: `bun scripts/fetch-centrales.ts`   (or `bun run data:centrales`)
 *      `--dry-run`    parse, check and report without writing
 *      `--file=PATH`  parse a downloaded CSV, no network
 *
 * Quarterly is enough: the registry changes when a plant opens or closes, and
 * capacity is read from CAMMESA every month anyway (`scripts/fetch-cammesa.ts`)
 * and joined by plant code in `src/content/energia/centrales.ts`. Run this one
 * after that one when a new plant shows up in the «sin ubicación» count.
 *
 * The few plants CAMMESA counts and the registry lacks are added by hand in
 * `scripts/lib/centrales.ts` (`AGREGADAS`), each with where its place was read.
 *
 * It refuses to write when a row has an unknown technology or province, sits
 * outside Argentina or repeats a code, and when the file lost more than a tenth
 * of the plants we already had.
 *
 * Licence: CC BY 4.0. Attribution is on the page.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCentrales,
  completar,
  type CentralRegistro,
} from "./lib/centrales";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, "../src/content/energia/data");
const OUT = path.join(DATA, "centrales.json");

const PAGE =
  "https://datos.energia.gob.ar/dataset/generacion-electrica-centrales-de-generacion-";
const CSV =
  "https://datos.energia.gob.ar/dataset/9e32300b-343f-41ac-adce-2566c62721ae/resource/f397bbf6-989e-4688-988f-f0d8ea6a9317/download/generacion_electrica_centrales_de_generacion.csv";

const args = process.argv.slice(2);
const file = args.find((a) => a.startsWith("--file="))?.slice("--file=".length);

async function load(): Promise<string> {
  if (file) return readFileSync(file, "utf8");
  const res = await fetch(CSV);
  if (!res.ok) throw new Error(`${CSV} → HTTP ${res.status}`);
  return res.text();
}

async function main(): Promise<void> {
  const { centrales: plants, sobran } = completar(buildCentrales(await load()));
  const stored = existsSync(OUT)
    ? (
        JSON.parse(readFileSync(OUT, "utf8")) as {
          centrales: CentralRegistro[];
        }
      ).centrales.length
    : 0;
  if (plants.length < stored * 0.9) {
    throw new Error(
      `the registry has ${plants.length} plants and we had ${stored}: that is a broken file, not closures`,
    );
  }
  const known = new Set(
    Object.keys(
      (
        JSON.parse(
          readFileSync(path.join(DATA, "cammesa-centrales.json"), "utf8"),
        ) as { centrales: Record<string, unknown> }
      ).centrales,
    ),
  );
  const joined = plants.filter((p) => p.codigo && known.has(p.codigo)).length;
  console.log(
    [
      `plants      ${plants.length} (we had ${stored})`,
      `with a code CAMMESA uses   ${joined}`,
      `without capacity here      ${plants.filter((p) => p.mw === null).length}`,
      ...(sobran.length
        ? [`now in the registry, delete from AGREGADAS: ${sobran.join(", ")}`]
        : []),
    ].join("\n"),
  );
  if (args.includes("--dry-run")) return;

  const head = {
    id: "centrales",
    source:
      "Secretaría de Energía — Centrales de generación (Datos Energía, CC BY 4.0)",
    sourceUrl: PAGE,
    generatedBy: "scripts/fetch-centrales.ts",
    fetched: new Date().toISOString().slice(0, 10),
  };
  // One plant per line, so a refresh diffs as the plants that changed.
  writeFileSync(
    OUT,
    `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "centrales": [\n${plants
      .map((p) => `    ${JSON.stringify(p)}`)
      .join(",\n")}\n  ]\n}\n`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
