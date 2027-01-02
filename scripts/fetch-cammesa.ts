#!/usr/bin/env bun
/**
 * Rebuilds the monthly data behind the energy atlas (/energia):
 *
 *   src/content/energia/data/cammesa.json            demand, generation, trade
 *   src/content/energia/data/cammesa-centrales.json  capacity and output by plant
 *   src/content/energia/data/cammesa-emision.json    CO₂ per kWh, and by fuel
 *   src/content/energia/data/cammesa-nuclear.json    each nuclear plant by month,
 *                                                    nuclear capacity by year
 *   src/content/energia/data/cammesa-eolica.json     wind capacity by year, and
 *                                                    when each plant last grew
 *   src/content/energia/data/cammesa-solar.json      the same for solar
 *   src/content/energia/data/cammesa-hidro.json      which dams are large, what
 *                                                    they generate, and capacity
 *                                                    by year and size
 *   src/content/energia/data/cammesa-termica.json    the thermal plants by kind
 *                                                    of machine, and the fuel
 *                                                    they burned by month
 *
 * Run: `bun scripts/fetch-cammesa.ts`   (or `bun run data:energia`)
 *      `--dry-run`       parse, check and report without writing
 *      `--revision`      accept files that end on a month already imported
 *      `--raw-dir=PATH`  parse archived `${slug}.xlsx` files, no network
 *
 * Monthly, or whenever: CAMMESA closes a month within the first weeks of the
 * next one and replaces the files in place, revising earlier months as it goes,
 * so every run rebuilds the whole series instead of appending to it. Skipping
 * two or three months loses nothing; the next run brings them all. Run it, read
 * the summary, commit the diff.
 *
 * ── When it refuses ───────────────────────────────────────────────────────
 * It writes nothing and exits non-zero when: no new month has appeared; the
 * files end on different months, or start later than what is already stored; a
 * month is missing; a province or technology has a name we have never seen; any
 * month's provinces do not add up to the total CAMMESA prints in the same file;
 * a month's emission factor is not its fuels' CO₂ over what the grid delivered;
 * or the yearly capacity of a source or a kind of thermal machine does not end on
 * the sum of its machines (`scripts/lib/cammesa.ts`).
 *
 * ── Why not datos.energia.gob.ar ──────────────────────────────────────────
 * The open-data portal carries CSV copies of these series stamped with a recent
 * date, whose rows stop in February 2020. The spreadsheets on CAMMESA's own
 * site are the live ones.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertKeepsHistory,
  assertNewer,
  buildCapacity,
  buildEmissions,
  buildSeries,
  buildThermal,
  commercialDates,
  totals,
  yearlyCapacity,
} from "./lib/cammesa";
import { readSheet } from "./lib/xlsx";
import {
  TERMICA_POR_NOMBRE,
  TERMICAS,
  type Termica,
} from "../src/content/energia/fuentes";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, "../src/content/energia/data");
const OUT = path.join(DATA, "cammesa.json");
const OUT_PLANTS = path.join(DATA, "cammesa-centrales.json");
const OUT_NUCLEAR = path.join(DATA, "cammesa-nuclear.json");
const OUT_WIND = path.join(DATA, "cammesa-eolica.json");
const OUT_SOLAR = path.join(DATA, "cammesa-solar.json");
const OUT_HYDRO = path.join(DATA, "cammesa-hidro.json");
const OUT_THERMAL = path.join(DATA, "cammesa-termica.json");
const OUT_EMISSIONS = path.join(DATA, "cammesa-emision.json");

const SOURCE_PAGE =
  "https://cammesaweb.cammesa.com/estadistica-informe-sintesis-mem/";

/** Download-manager ids, read off the page above. The id is what the server
 * answers to; the slug is there so the URL says what it is. */
const FILES = {
  "demanda-mensual": 41426,
  "generacion-local-mensual": 41434,
  "balance-mensual": 41410,
  "potencia-instalada": 41444,
  "factor-de-emision": 41432,
  "combustibles-mensual": 41416,
} as const;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const revision = args.includes("--revision");
const rawDir = args
  .find((a) => a.startsWith("--raw-dir="))
  ?.slice("--raw-dir=".length);

async function load(slug: keyof typeof FILES): Promise<Buffer> {
  if (rawDir) return readFileSync(path.join(rawDir, `${slug}.xlsx`));
  const url = `https://cammesaweb.cammesa.com/download/${slug}/?wpdmdl=${FILES[slug]}`;
  // The server answers a bare client with a 403 page.
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main(): Promise<void> {
  const [demand, generation, balance, capacity, emission, fuel] =
    await Promise.all([
      load("demanda-mensual"),
      load("generacion-local-mensual"),
      load("balance-mensual"),
      load("potencia-instalada"),
      load("factor-de-emision"),
      load("combustibles-mensual"),
    ]);

  const generationGrid = readSheet(generation);
  const series = buildSeries(readSheet(demand), generationGrid);
  const { months } = series;
  const last = months[months.length - 1];

  const storedMonths = existsSync(OUT)
    ? (JSON.parse(readFileSync(OUT, "utf8")) as { months: string[] }).months
    : [];
  const stored = storedMonths.at(-1);
  if (!revision) assertNewer(stored ?? null, last);
  assertKeepsHistory(storedMonths[0] ?? null, months[0]);

  const capacityGrid = readSheet(capacity);
  const power = buildCapacity(capacityGrid);
  if (power.period !== last) {
    throw new Error(`capacity is of ${power.period}, the series end ${last}`);
  }

  const byYear = (label: string, machines: number) => {
    const years = yearlyCapacity(capacityGrid, label);
    const now = years[years.length - 1];
    // Hundredths may differ: the yearly line is rounded on its own.
    if (Math.abs(now.mw - machines) > 0.02) {
      throw new Error(
        `«${label}» capacity: ${now.mw} MW in ${now.anio}, ${machines} MW by machine`,
      );
    }
    return years;
  };
  const nuclearByYear = byYear("Nuclear", power.potencia.nuclear);
  const windByYear = byYear("Eólica", power.potencia.eolica);
  const solarByYear = byYear("Solar", power.potencia.solar);
  const largeHydro = power.hidroGrandes.reduce(
    (s, code) => s + power.centrales[code].mw,
    0,
  );
  const largeByYear = byYear("Hidráulica > 50 MW", largeHydro);
  const smallByYear = byYear(
    "Hidráulica < 50 MW",
    power.potencia.hidro - largeHydro,
  );

  const thermal = buildThermal(
    generationGrid,
    capacityGrid,
    readSheet(fuel),
    months,
  );
  const thermalByYear = Object.fromEntries(
    Object.entries(TERMICA_POR_NOMBRE).map(([label, kind]) => [
      kind,
      byYear(
        label,
        Object.values(thermal.centrales).reduce(
          (s, plant) => s + (plant[kind] ?? 0),
          0,
        ),
      ),
    ]),
  ) as Record<Termica, { anio: number; mw: number }[]>;

  const emissions = buildEmissions(readSheet(emission), months);

  // GWh in this one file, MWh in the rest.
  const grid = readSheet(balance);
  const trade = (label: string) => {
    const row = totals(grid, label, 1);
    return months.map((period) => {
      const gwh = row.get(period);
      if (gwh === undefined) throw new Error(`balance: no ${label} ${period}`);
      return Math.round(gwh * 1000);
    });
  };

  // What Ley 27.191 counts as renewable: wind, solar, bio and hydro up to 50 MW.
  // Our six sources fold the small dams into the large, so this one line is
  // taken as CAMMESA prints it.
  const official = totals(generationGrid, "Renovable");
  const renovableLey = months.map((period) =>
    Math.round(official.get(period) as number),
  );

  const fetched = new Date().toISOString().slice(0, 10);
  const common = {
    source: "CAMMESA — Estadísticas del Informe Síntesis del MEM",
    sourceUrl: SOURCE_PAGE,
    generatedBy: "scripts/fetch-cammesa.ts",
    fetched,
  };
  const { porCentral, nucleares, hidroGrande, ...rest } = series;
  // One line per series: a monthly refresh then reads as one line changed per
  // series rather than as three thousand appended numbers.
  const compact = (value: unknown) =>
    JSON.stringify(value, null, 2).replace(
      /\[\s+([^\]]*?)\s+\]/g,
      (_, inner: string) => `[${inner.replace(/\s+/g, " ")}]`,
    );
  const body = compact({
    id: "cammesa",
    ...common,
    unit: "MWh",
    ...rest,
    renovableLey,
    intercambio: {
      importacion: trade("Importacion"),
      exportacion: trade("Exportacion"),
    },
    potencia: power.potencia,
  });
  // One line per month here, and one object: three new months are three new
  // lines, and a person can read, check or add one without counting positions.
  const emissionBody = JSON.stringify(
    {
      id: "cammesa-emision",
      ...common,
      unit: "factor: g CO₂/kWh; oferta, mwh: MWh; tco2: t CO₂",
      meses: months.map((mes, i) => ({
        mes,
        factor: emissions.factor[i],
        oferta: emissions.oferta[i],
        ...Object.fromEntries(
          Object.entries(emissions.combustibles).map(([id, c]) => [
            id,
            { mwh: c.mwh[i], tco2: c.tco2[i] },
          ]),
        ),
      })),
    },
    null,
    2,
  ).replace(
    /^ {4}\{[\s\S]*?^ {4}\}/gm,
    (month) => `    ${month.trim().replace(/\s*\n\s*/g, " ")}`,
  );

  const nuclearBody = compact({
    id: "cammesa-nuclear",
    ...common,
    unit: "mwh: MWh; mw: MW",
    months,
    centrales: Object.fromEntries(
      Object.entries(nucleares)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([code, mwh]) => {
          const plant = power.centrales[code];
          if (!plant) throw new Error(`no capacity for nuclear plant ${code}`);
          return [code, { mw: plant.mw, mwh }];
        }),
    ),
    potenciaAnual: nuclearByYear,
  });

  const farmsBody = (
    fuente: "eolica" | "solar",
    potenciaAnual: typeof windByYear,
  ) =>
    compact({
      id: `cammesa-${fuente}`,
      ...common,
      unit: "mw: MW",
      potenciaAnual,
      habilitacion: commercialDates(capacityGrid, fuente),
    });

  const hydroBody = compact({
    id: "cammesa-hidro",
    ...common,
    unit: "mwhGrandes: MWh; grandes, chicas: MW",
    centralesGrandes: power.hidroGrandes,
    // On the months of `cammesa.json`; the small ones are the rest.
    mwhGrandes: hidroGrande,
    potenciaAnual: largeByYear.map(({ anio, mw }, i) => ({
      anio,
      grandes: mw,
      chicas: smallByYear[i].mw,
    })),
  });

  const thermalBody = compact({
    id: "cammesa-termica",
    ...common,
    unit: "mwh: MWh; potenciaAnual, centrales: MW; consumo: gas dam³, gasoil m³, fueloil t, carbon t",
    // On the months of `cammesa.json`.
    mwh: thermal.mwh,
    consumo: thermal.consumo,
    potenciaAnual: thermalByYear.cc.map(({ anio }, i) => ({
      anio,
      ...Object.fromEntries(
        TERMICAS.map((kind) => [kind, thermalByYear[kind][i].mw]),
      ),
    })),
    centrales: thermal.centrales,
    quemaron: thermal.quemaron,
  })
    // A plant a line, and a year a line.
    .replace(
      /\{\s+("(?:anio|cc|tg|tv|di)"[^{}]*?)\s+\}/g,
      (_, inner: string) => `{ ${inner.replace(/\s*\n\s*/g, " ")} }`,
    );

  const codes = [
    ...new Set([...Object.keys(power.centrales), ...Object.keys(porCentral)]),
  ].sort();
  const plants = {
    id: "cammesa-centrales",
    ...common,
    period: last,
    centrales: Object.fromEntries(
      codes.map((code) => [
        code,
        {
          ...(power.centrales[code] ?? {}),
          ...(porCentral[code] === undefined
            ? {}
            : { mwh12: Math.round(porCentral[code]) }),
        },
      ]),
    ),
  };

  const total = (values: number[]) =>
    values.slice(-12).reduce((s, v) => s + v, 0) / 1e6;
  const generated = Object.values(series.provincias).reduce(
    (s, p) =>
      s +
      Object.values(p.generacion).reduce((t, values) => t + total(values), 0),
    0,
  );
  console.log(
    [
      `months      ${months[0]} … ${last} (${months.length}), stored until ${stored ?? "—"}`,
      `demand      ${Object.values(series.demanda)
        .reduce((s, v) => s + total(v), 0)
        .toFixed(2)} TWh in the last twelve`,
      `generation  ${generated.toFixed(2)} TWh`,
      `capacity    ${Object.values(power.potencia)
        .reduce((s, v) => s + v, 0)
        .toFixed(0)} MW in ${Object.keys(power.centrales).length} plants`,
      `emission    ${emissions.factor.at(-1)} g CO₂/kWh in ${last}`,
      `provinces   ${Object.keys(series.provincias).length}, every month within tolerance of CAMMESA's totals`,
    ].join("\n"),
  );
  if (dryRun) return;
  writeFileSync(OUT, `${body}\n`);
  writeFileSync(OUT_EMISSIONS, `${emissionBody}\n`);
  writeFileSync(OUT_NUCLEAR, `${nuclearBody}\n`);
  writeFileSync(OUT_WIND, `${farmsBody("eolica", windByYear)}\n`);
  writeFileSync(OUT_SOLAR, `${farmsBody("solar", solarByYear)}\n`);
  writeFileSync(OUT_HYDRO, `${hydroBody}\n`);
  writeFileSync(OUT_THERMAL, `${thermalBody}\n`);
  writeFileSync(
    OUT_PLANTS,
    `${JSON.stringify(plants, null, 2).replace(/\{\s+("(?:mw|mwh12)[^{}]*?)\s+\}/g, (_, inner: string) => `{ ${inner.replace(/\s*\n\s*/g, " ")} }`)}\n`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
