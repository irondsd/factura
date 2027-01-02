/**
 * Reading CAMMESA's «Informe Síntesis» workbooks — the pure half of
 * `scripts/fetch-cammesa.ts`, separated so the checks that decide whether an
 * import is allowed to happen can be tested without a network.
 *
 * Every workbook has the same shape: a block of ready-made totals at the top,
 * with the months across, and a flat detail table under it, one row per agent
 * or machine per month. The atlas is built from the *detail*, because only the
 * detail knows the province, and then checked against the totals.
 */
import {
  FUENTE_POR_CODIGO,
  FUENTE_POR_NOMBRE,
  TERMICA_POR_CODIGO,
  TERMICA_POR_NOMBRE,
  TERMICAS,
  type Fuente,
  type Termica,
} from "../../src/content/energia/fuentes";
import {
  provinciaPorAlias,
  type ProvinciaId,
} from "../../src/content/energia/provincias";
import { months } from "./months";
import type { Cell } from "./xlsx";

/** How far a month's provinces may sit from CAMMESA's own total. Demand matches
 * to the decimal; generation does not quite (in February 2026 the machine rows
 * are 0,07 % short of the total), so this is the smallest round tolerance that
 * lets the published file through. */
export const TOLERANCE = 0.001;

/** An Excel date serial → "YYYY-MM". */
export function periodOf(serial: Cell): string {
  if (typeof serial !== "number") {
    throw new Error(`not an Excel date: ${JSON.stringify(serial)}`);
  }
  return new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000)
    .toISOString()
    .slice(0, 7);
}

const isText = (cell: Cell, text: string): boolean =>
  typeof cell === "string" && cell.trim() === text;

/** The detail table: every row under the header that carries `MES` and `last`,
 * as records keyed by header. Columns are found by name — CAMMESA has moved
 * them between files, and the two capacity sheets disagree on the order. */
export function detail(
  grid: readonly Cell[][],
  last: string,
): Record<string, Cell>[] {
  const at = grid.findIndex(
    (row) =>
      row.some((c) => isText(c, "MES")) && row.some((c) => isText(c, last)),
  );
  if (at < 0) throw new Error(`no detail header with MES and «${last}»`);
  const names = grid[at].map((c) => (typeof c === "string" ? c.trim() : ""));
  return grid
    .slice(at + 1)
    .filter((row) => typeof row[0] === "number")
    .map((row) =>
      Object.fromEntries(
        names.flatMap((name, i) => (name ? [[name, row[i]]] : [])),
      ),
    );
}

/** One line of the totals block, by month. */
export function totals(
  grid: readonly Cell[][],
  label: string,
  column = 0,
): Map<string, number> {
  const header = grid.findIndex(
    (row) => row.filter((c) => typeof c === "number" && c > 40_000).length > 6,
  );
  const row = grid.find((r) => isText(r[column], label));
  if (header < 0 || !row) throw new Error(`no totals row «${label}»`);
  const out = new Map<string, number>();
  grid[header].forEach((serial, i) => {
    if (typeof serial === "number" && typeof row[i] === "number") {
      out.set(periodOf(serial), row[i]);
    }
  });
  return out;
}

const text = (cell: Cell | undefined): string => String(cell ?? "").trim();
const number = (cell: Cell | undefined): number =>
  typeof cell === "number" ? cell : 0;

function provinceOf(row: Record<string, Cell>): ProvinciaId {
  const name = text(row.PROVINCIA);
  const id = provinciaPorAlias(name);
  if (!id) throw new Error(`unknown province ${JSON.stringify(name)}`);
  return id;
}

/** Who bought it, in the three groups CAMMESA's own report uses. */
export const DEMANDA_TIPOS = ["residencial", "comercial", "grandes"] as const;
export type DemandaTipo = (typeof DEMANDA_TIPOS)[number];

const TIPO_POR_TARIFA: Record<string, DemandaTipo> = {
  Residencial: "residencial",
  Comercial: "comercial",
  "Industrial/Comercial Grande": "grandes",
};

export type ProvinciaSeries = {
  demanda: number[];
  residencial: number[];
  generacion: Partial<Record<Fuente, number[]>>;
};

export type Series = {
  months: string[];
  /** National demand by kind of buyer, MWh. */
  demanda: Record<DemandaTipo, number[]>;
  provincias: Partial<Record<ProvinciaId, ProvinciaSeries>>;
  /** Net generation per plant code over the last twelve months, MWh. */
  porCentral: Record<string, number>;
  /** Every month of each nuclear plant, by plant code, MWh. Only these: with
   * two plants in one province the province's series cannot tell them apart,
   * and a plant that stops for two years is what their page is about. */
  nucleares: Record<string, number[]>;
  /** The dams CAMMESA counts as large («Hidráulica»), all together, MWh. The
   * rest of the hydro generation is what Ley 27.191 calls renewable. */
  hidroGrande: number[];
};

/** Both monthly workbooks → the atlas series, or an error saying which month
 * or which name does not add up. Nothing here is repaired. */
export function buildSeries(
  demandGrid: readonly Cell[][],
  generationGrid: readonly Cell[][],
): Series {
  const demand = detail(demandGrid, "DEMANDA [MWh]");
  const generation = detail(generationGrid, "GENERACION NETA");

  const seen = (rows: Record<string, Cell>[]) =>
    [...new Set(rows.map((r) => periodOf(r.MES)))].sort();
  const axis = seen(demand);
  const other = seen(generation);
  if (axis.join() !== other.join()) {
    throw new Error(
      `the two files cover different months: demand to ${axis.at(-1)}, generation to ${other.at(-1)}`,
    );
  }
  if (axis.join() !== months(axis[0], axis[axis.length - 1]).join()) {
    throw new Error("a month is missing in the middle of the series");
  }
  const at = new Map(axis.map((period, i) => [period, i]));
  const blank = () => axis.map(() => 0);

  const series: Series = {
    months: axis,
    demanda: { residencial: blank(), comercial: blank(), grandes: blank() },
    provincias: {},
    porCentral: {},
    nucleares: {},
    hidroGrande: blank(),
  };
  const province = (id: ProvinciaId): ProvinciaSeries =>
    (series.provincias[id] ??= {
      demanda: blank(),
      residencial: blank(),
      generacion: {},
    });

  for (const row of demand) {
    const i = at.get(periodOf(row.MES)) as number;
    const mwh = number(row["DEMANDA [MWh]"]);
    const tariff = text(row["CATEGORIA TARIFA"]);
    const kind = TIPO_POR_TARIFA[tariff];
    if (!kind) throw new Error(`unknown tariff ${JSON.stringify(tariff)}`);
    const target = province(provinceOf(row));
    target.demanda[i] += mwh;
    if (kind === "residencial") target.residencial[i] += mwh;
    series.demanda[kind][i] += mwh;
  }

  const lastYear = axis.length - 12;
  for (const row of generation) {
    const code = text(row.TECNOLOGIA);
    // Batteries give back what they took from the grid: storage, not a source,
    // and CAMMESA's own total leaves them out too.
    if (code === "BAT") continue;
    const source = FUENTE_POR_CODIGO[code];
    if (!source) throw new Error(`unknown technology ${JSON.stringify(code)}`);
    const i = at.get(periodOf(row.MES)) as number;
    const mwh = number(row["GENERACION NETA"]);
    (province(provinceOf(row)).generacion[source] ??= blank())[i] += mwh;
    const plant = text(row.CENTRAL);
    if (source === "nuclear") (series.nucleares[plant] ??= blank())[i] += mwh;
    if (code === "HI>50") series.hidroGrande[i] += mwh;
    if (i >= lastYear) {
      series.porCentral[plant] = (series.porCentral[plant] ?? 0) + mwh;
    }
  }

  // Every month, both ways, against the total the same file prints.
  const provinces = Object.values(series.provincias);
  check(
    "demand",
    axis,
    axis.map((_, i) => provinces.reduce((s, p) => s + p.demanda[i], 0)),
    totals(demandGrid, "DEMANDA LOCAL"),
  );
  check(
    "generation",
    axis,
    axis.map((_, i) =>
      provinces.reduce(
        (s, p) => s + Object.values(p.generacion).reduce((t, g) => t + g[i], 0),
        0,
      ),
    ),
    totals(generationGrid, "TOTAL [MWh]"),
  );
  check(
    "large hydro",
    axis,
    series.hidroGrande,
    totals(generationGrid, "Hidráulica"),
  );

  // Whole MWh: the smallest province-month is thousands of them.
  const round = (values: number[]) => values.map((v) => Math.round(v));
  for (const kind of DEMANDA_TIPOS) {
    series.demanda[kind] = round(series.demanda[kind]);
  }
  for (const p of provinces) {
    p.demanda = round(p.demanda);
    p.residencial = round(p.residencial);
    for (const [source, values] of Object.entries(p.generacion)) {
      p.generacion[source as Fuente] = round(values);
    }
  }
  for (const [plant, values] of Object.entries(series.nucleares)) {
    series.nucleares[plant] = round(values);
  }
  series.hidroGrande = round(series.hidroGrande);
  return series;
}

function check(
  what: string,
  axis: readonly string[],
  sums: readonly number[],
  official: ReadonlyMap<string, number>,
  unit = "MWh",
): void {
  axis.forEach((period, i) => {
    const total = official.get(period);
    if (total === undefined) {
      throw new Error(`${what}: CAMMESA prints no total for ${period}`);
    }
    if (Math.abs(sums[i] - total) > total * TOLERANCE) {
      throw new Error(
        `${what} ${period}: the rows add up to ${Math.round(sums[i])} ${unit}, CAMMESA says ${Math.round(total)}`,
      );
    }
  });
}

export type Capacity = {
  period: string;
  /** MW by source, the machines that count towards CAMMESA's total. */
  potencia: Record<Fuente, number>;
  /** One entry per plant code. */
  centrales: Record<
    string,
    { mw: number; nombre: string; provincia: ProvinciaId; fuente: Fuente }
  >;
  /** The codes of the dams CAMMESA counts as large. Nearly the ones of 50 MW or
   * more: Nihuil III has 42 and is counted with them. */
  hidroGrandes: string[];
};

/** «Potencia Instalada»: machines → plants and national totals by source. */
export function buildCapacity(grid: readonly Cell[][]): Capacity {
  const rows = detail(grid, "POTENCIA INSTALADA [MW]");
  const potencia = {
    termica: 0,
    hidro: 0,
    eolica: 0,
    nuclear: 0,
    solar: 0,
    bio: 0,
  } satisfies Record<Fuente, number>;
  const centrales: Capacity["centrales"] = {};
  const hidroGrandes = new Set<string>();
  const periods = new Set<string>();
  for (const row of rows) {
    periods.add(periodOf(row.MES));
    const name = text(row.TECNOLOGIA);
    const fuente = FUENTE_POR_NOMBRE[name];
    if (!fuente) throw new Error(`unknown technology ${JSON.stringify(name)}`);
    const mw = number(row["POTENCIA INSTALADA [MW]"]);
    potencia[fuente] += mw;
    if (name === "Hidráulica") hidroGrandes.add(text(row.CENTRAL));
    const plant = (centrales[text(row.CENTRAL)] ??= {
      mw: 0,
      nombre: text(row["AGENTE DESCRIPCION"]),
      provincia: provinceOf(row),
      fuente,
    });
    plant.mw += mw;
  }
  if (periods.size !== 1) {
    throw new Error(`capacity mixes months: ${[...periods].join(", ")}`);
  }
  const tidy = (mw: number) => Math.round(mw * 100) / 100;
  for (const source of Object.keys(potencia) as Fuente[]) {
    potencia[source] = tidy(potencia[source]);
  }
  for (const plant of Object.values(centrales)) plant.mw = tidy(plant.mw);
  return {
    period: [...periods][0],
    potencia,
    centrales,
    hidroGrandes: [...hidroGrandes].sort(),
  };
}

/** One line of «Potencia Anual Instalada», the block above the machines: the
 * capacity at the end of each year and, for the current one, to date. Its
 * header carries plain years, not dates, so `totals` does not see it. */
export function yearlyCapacity(
  grid: readonly Cell[][],
  label: string,
): { anio: number; mw: number }[] {
  const header = grid.find((row) => isText(row[0], "TIPO"));
  const row = grid.find((r) => isText(r[0], label));
  if (!header || !row) throw new Error(`capacity: no yearly row «${label}»`);
  const years = header.flatMap((cell, i) =>
    typeof cell === "number" ? [{ anio: cell, mw: row[i] }] : [],
  );
  return years.map(({ anio, mw }, i) => {
    if (typeof mw !== "number" || anio !== years[0].anio + i) {
      throw new Error(`capacity: no «${label}» for ${years[0].anio + i}`);
    }
    return { anio, mw: Math.round(mw * 100) / 100 };
  });
}

/** When each plant of one source went into commercial operation, by plant code,
 * as "YYYY-MM-DD". A plant with several machines gets the latest of their
 * dates, and one that was extended carries the date of the extension, so this
 * says when capacity last grew, not when the plant opened. CAMMESA leaves the
 * column blank for what was running before 2019. */
export function commercialDates(
  grid: readonly Cell[][],
  source: Fuente,
): Record<string, string> {
  const dates: Record<string, string> = {};
  for (const row of detail(grid, "POTENCIA INSTALADA [MW]")) {
    if (FUENTE_POR_NOMBRE[text(row.TECNOLOGIA)] !== source) continue;
    const column = Object.keys(row).find((name) =>
      name.startsWith("FECHA HABILITACIÓN COMERCIAL"),
    );
    if (!column) throw new Error("capacity: no commercial operation dates");
    const serial = row[column];
    if (typeof serial !== "number") continue;
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const code = text(row.CENTRAL);
    if (!dates[code] || date > dates[code]) dates[code] = date;
  }
  return Object.fromEntries(
    Object.entries(dates).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/** The fuels CAMMESA burns, by the name «Factor de Emisión» gives them. */
export const COMBUSTIBLES = {
  gas: "GAS NATURAL",
  gasoil: "GAS OIL",
  fueloil: "FUEL OIL",
  carbon: "CARBON",
} as const;
export type Combustible = keyof typeof COMBUSTIBLES;

export type Emissions = {
  /** Grams of CO₂ per kWh the grid delivered, as CAMMESA prints it. */
  factor: number[];
  /** Everything the grid delivered, imports included, MWh. */
  oferta: number[];
  /** What each fuel generated (MWh) and emitted (tonnes of CO₂). */
  combustibles: Record<Combustible, { mwh: number[]; tco2: number[] }>;
};

/** One line of one block of «Factor de Emisión». That sheet repeats its labels
 * («GAS NATURAL» is in four blocks), so a line is found by its block's title,
 * and each title row carries the months itself. */
function blockRow(
  grid: readonly Cell[][],
  title: string,
  label: string,
  axis: readonly string[],
): number[] {
  const at = grid.findIndex((row) => isText(row[0], title));
  if (at < 0) throw new Error(`emissions: no block «${title}»`);
  let end = at + 1;
  while (end < grid.length && grid[end][1] !== null) end++;
  const row = grid.slice(at + 1, end).find((r) => isText(r[1], label));
  if (!row) throw new Error(`emissions: no «${label}» in «${title}»`);
  const values = new Map(
    grid[at].flatMap((serial, i): [string, Cell][] =>
      typeof serial === "number" ? [[periodOf(serial), row[i]]] : [],
    ),
  );
  return axis.map((period) => {
    const value = values.get(period);
    if (typeof value !== "number") {
      throw new Error(`emissions: no «${title}» «${label}» for ${period}`);
    }
    return value;
  });
}

/** «Factor de Emisión» → the monthly factor and what it is made of, on the
 * months of the other files. The factor is CAMMESA's own; it is recomputed from
 * the fuels only to be sure we are reading the line we think we are. */
export function buildEmissions(
  grid: readonly Cell[][],
  axis: readonly string[],
): Emissions {
  const factor = blockRow(grid, "EMISIONES UNITARIO OFERTA", "OFERTA", axis);
  const oferta = blockRow(grid, "BALANCE OFERTA", "OFERTA TOTAL", axis);
  const combustibles = Object.fromEntries(
    Object.entries(COMBUSTIBLES).map(([id, label]) => [
      id,
      {
        mwh: blockRow(grid, "GENERACION TERMICA", label, axis),
        tco2: blockRow(grid, "EMISIONES TOTAL", label, axis).map(
          (millions) => millions * 1e6,
        ),
      },
    ]),
  ) as Emissions["combustibles"];

  axis.forEach((period, i) => {
    const sum = Object.values(combustibles).reduce((s, c) => s + c.tco2[i], 0);
    const own = sum / oferta[i];
    if (Math.abs(own - factor[i]) > factor[i] * TOLERANCE) {
      throw new Error(
        `emissions ${period}: the fuels give ${own.toFixed(4)} t/MWh, CAMMESA says ${factor[i].toFixed(4)}`,
      );
    }
  });

  const round = (values: number[]) => values.map((v) => Math.round(v));
  for (const c of Object.values(combustibles)) {
    c.mwh = round(c.mwh);
    c.tco2 = round(c.tco2);
  }
  return {
    // t/MWh is kg/kWh; two decimals of a gram is more than the source supports.
    factor: factor.map((v) => Math.round(v * 1e5) / 100),
    oferta: round(oferta),
    combustibles,
  };
}

/** The same fuels by the name «Combustibles» gives them, which is not quite the
 * one above, in the unit each is measured in there. */
const COMBUSTIBLE_FISICO: Record<string, Combustible> = {
  "GAS NATURAL": "gas", // dam³
  "GAS OIL": "gasoil", // m³
  "FUEL OIL": "fueloil", // t
  "CARBÓN MINERAL": "carbon", // t
};

export type Thermal = {
  /** Net generation by kind of machine, MWh. */
  mwh: Record<Termica, number[]>;
  /** Capacity of each plant by kind of machine, MW. */
  centrales: Record<string, Partial<Record<Termica, number>>>;
  /** What was burned: gas in dam³, gasoil in m³, fuel oil and coal in tonnes. */
  consumo: Record<Combustible, number[]>;
  /** What each plant burned at some point of the last twelve months. */
  quemaron: Record<string, Combustible[]>;
};

/** The thermal plants taken apart: by kind of machine, and by what they burn.
 * Both go through their own file's totals, like everything else here. */
export function buildThermal(
  generationGrid: readonly Cell[][],
  capacityGrid: readonly Cell[][],
  fuelGrid: readonly Cell[][],
  axis: readonly string[],
): Thermal {
  const at = new Map(axis.map((period, i) => [period, i]));
  const blank = () => axis.map(() => 0);
  const month = (row: Record<string, Cell>): number => {
    const period = periodOf(row.MES);
    const i = at.get(period);
    if (i === undefined) throw new Error(`thermal: ${period} is off the axis`);
    return i;
  };
  const round = (values: number[]) => values.map((v) => Math.round(v));

  const mwh: Thermal["mwh"] = {
    cc: blank(),
    tg: blank(),
    tv: blank(),
    di: blank(),
  };
  for (const row of detail(generationGrid, "GENERACION NETA")) {
    const kind = TERMICA_POR_CODIGO[text(row.TECNOLOGIA)];
    if (kind) mwh[kind][month(row)] += number(row["GENERACION NETA"]);
  }
  check(
    "thermal",
    axis,
    axis.map((_, i) => TERMICAS.reduce((s, kind) => s + mwh[kind][i], 0)),
    totals(generationGrid, "Térmica"),
  );

  const centrales: Thermal["centrales"] = {};
  for (const row of detail(capacityGrid, "POTENCIA INSTALADA [MW]")) {
    const kind = TERMICA_POR_NOMBRE[text(row.TECNOLOGIA)];
    if (!kind) continue;
    const plant = (centrales[text(row.CENTRAL)] ??= {});
    plant[kind] = (plant[kind] ?? 0) + number(row["POTENCIA INSTALADA [MW]"]);
  }

  const consumo: Thermal["consumo"] = {
    gas: blank(),
    gasoil: blank(),
    fueloil: blank(),
    carbon: blank(),
  };
  const quemaron = new Map<string, Set<Combustible>>();
  for (const row of detail(fuelGrid, "CONSUMO")) {
    const name = text(row.COMBUSTIBLE);
    const fuel = COMBUSTIBLE_FISICO[name];
    if (!fuel) throw new Error(`unknown fuel ${JSON.stringify(name)}`);
    const i = month(row);
    const amount = number(row.CONSUMO);
    consumo[fuel][i] += amount;
    // A biomass plant that starts up on gas is in the total and is not one of
    // these plants.
    if (
      amount > 0 &&
      i >= axis.length - 12 &&
      TERMICA_POR_CODIGO[text(row.TECNOLOGIA)]
    ) {
      const code = text(row.CENTRAL);
      quemaron.set(code, (quemaron.get(code) ?? new Set()).add(fuel));
    }
  }
  for (const [name, fuel] of Object.entries(COMBUSTIBLE_FISICO)) {
    check(name, axis, consumo[fuel], totals(fuelGrid, name), "units");
  }

  const sorted = <T>(entries: Iterable<[string, T]>): Record<string, T> =>
    Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));
  return {
    mwh: Object.fromEntries(
      TERMICAS.map((kind) => [kind, round(mwh[kind])]),
    ) as Thermal["mwh"],
    centrales: sorted(
      Object.entries(centrales).map(([code, plant]) => [
        code,
        Object.fromEntries(
          TERMICAS.flatMap((kind) =>
            plant[kind] === undefined
              ? []
              : [[kind, Math.round(plant[kind] * 100) / 100]],
          ),
        ),
      ]),
    ),
    consumo: Object.fromEntries(
      Object.entries(consumo).map(([fuel, values]) => [fuel, round(values)]),
    ) as Thermal["consumo"],
    quemaron: sorted(
      [...quemaron].map(([code, fuels]) => [
        code,
        (Object.keys(COMBUSTIBLES) as Combustible[]).filter((f) =>
          fuels.has(f),
        ),
      ]),
    ),
  };
}

/** Every run rewrites the whole series, so files that dropped their oldest year
 * would erase it from the site without a word. */
export function assertKeepsHistory(
  storedFirst: string | null,
  incomingFirst: string,
): void {
  if (storedFirst !== null && incomingFirst > storedFirst) {
    throw new Error(
      `CAMMESA's files now start in ${incomingFirst}; the stored series starts in ${storedFirst} and those months would be lost.`,
    );
  }
}

/** The gate on running at all: the file has to end after what is committed. */
export function assertNewer(stored: string | null, incoming: string): void {
  if (stored !== null && incoming <= stored) {
    throw new Error(
      `CAMMESA has not published a new month: its files end in ${incoming} and ${stored} is already imported. Re-run with --revision to take corrections to months already published.`,
    );
  }
}
