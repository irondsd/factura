import { describe, expect, it } from "vitest";
import {
  assertKeepsHistory,
  assertNewer,
  buildCapacity,
  buildEmissions,
  buildSeries,
  buildThermal,
  commercialDates,
  periodOf,
  yearlyCapacity,
} from "./cammesa";
import type { Cell } from "./xlsx";

/** "2026-02" → the serial Excel stores for its first day. */
const serial = (period: string) =>
  (Date.parse(`${period}-01T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;

const YEAR = Array.from(
  { length: 12 },
  (_, i) => `2026-${String(i + 1).padStart(2, "0")}`,
);

/** The two workbooks as CAMMESA lays them out: totals with the months across,
 * then the detail. Buenos Aires uses 100 MWh a month and Córdoba 50; one plant
 * in each generates as much, and a battery that must be left out. */
function workbooks({
  months = YEAR,
  demandTotal = 150,
  generationTotal = 150,
  province = "CORDOBA",
  technology = "TV",
  generationMonths = months,
  largeHydro = 0,
}: {
  months?: string[];
  demandTotal?: number;
  generationTotal?: number;
  province?: string;
  technology?: string;
  generationMonths?: string[];
  largeHydro?: number;
} = {}): [Cell[][], Cell[][]] {
  const totals = (label: string, value: number, axis: string[]): Cell[][] => [
    ["Informe", ...axis.map(() => null)],
    [null, ...axis.map(serial)],
    [label, ...axis.map(() => value)],
  ];
  return [
    [
      ...totals("DEMANDA LOCAL", demandTotal, months),
      ["MES", "PROVINCIA", "CATEGORIA TARIFA", "DEMANDA [MWh]"],
      ...months.flatMap((m): Cell[][] => [
        [serial(m), "BUENOS AIRES", "Residencial", 60],
        [serial(m), "BUENOS AIRES", "Comercial", 40],
        [serial(m), province, "Industrial/Comercial Grande", 50],
      ]),
    ],
    [
      ...totals("TOTAL [MWh]", generationTotal, generationMonths),
      // CAMMESA prints the large dams on a line of their own.
      ["Hidráulica ", ...generationMonths.map(() => largeHydro)],
      ["MES", "CENTRAL", "PROVINCIA", "TECNOLOGIA", "GENERACION NETA"],
      ...generationMonths.flatMap((m): Cell[][] => [
        [serial(m), "COST", "BUENOS AIRES", technology, 100],
        [serial(m), "ARRO", "CORDOBA", "EOL", 50],
        [serial(m), "PILA", "CORDOBA", "BAT", 7],
      ]),
    ],
  ];
}

describe("buildSeries", () => {
  it("keeps every month of each nuclear plant, and only of those", () => {
    expect(buildSeries(...workbooks({ technology: "NUC" })).nucleares).toEqual({
      COST: YEAR.map(() => 100),
    });
    expect(buildSeries(...workbooks()).nucleares).toEqual({});
  });

  it("keeps the large dams apart from the small ones", () => {
    const dams = (largeHydro: number) =>
      buildSeries(...workbooks({ technology: "HI>50", largeHydro }));
    const series = dams(100);
    expect(series.hidroGrande).toEqual(YEAR.map(() => 100));
    expect(series.provincias["buenos-aires"]?.generacion.hidro?.[0]).toBe(100);
    expect(() => dams(90)).toThrow(
      /large hydro 2026-01: the rows add up to 100 MWh, CAMMESA says 90/,
    );
  });

  it("adds the detail up by province, source and buyer", () => {
    const series = buildSeries(...workbooks());
    expect(series.months).toEqual(YEAR);
    expect(series.demanda.residencial[0]).toBe(60);
    expect(series.demanda.grandes[11]).toBe(50);
    expect(series.provincias["buenos-aires"]?.demanda[0]).toBe(100);
    expect(series.provincias["buenos-aires"]?.generacion.termica?.[0]).toBe(
      100,
    );
    expect(series.provincias.cordoba?.generacion.eolica?.[0]).toBe(50);
    // Twelve months of it, and no battery.
    expect(series.porCentral).toEqual({ COST: 1200, ARRO: 600 });
  });

  it("refuses a month whose provinces do not add up to the total", () => {
    expect(() => buildSeries(...workbooks({ demandTotal: 151 }))).toThrow(
      /demand 2026-01: the rows add up to 150 MWh, CAMMESA says 151/,
    );
    expect(() => buildSeries(...workbooks({ generationTotal: 157 }))).toThrow(
      /generation 2026-01/,
    );
  });

  it("lets through the rounding CAMMESA's own files carry", () => {
    expect(() =>
      buildSeries(...workbooks({ generationTotal: 150.1 })),
    ).not.toThrow();
  });

  it("refuses a name it does not know rather than dropping the row", () => {
    expect(() => buildSeries(...workbooks({ province: "ATLANTIDA" }))).toThrow(
      /unknown province "ATLANTIDA"/,
    );
    expect(() => buildSeries(...workbooks({ technology: "FUS" }))).toThrow(
      /unknown technology "FUS"/,
    );
  });

  it("refuses files that end in different months, or skip one", () => {
    expect(() =>
      buildSeries(...workbooks({ generationMonths: YEAR.slice(0, 11) })),
    ).toThrow(/different months/);
    const gap = ["2025-12", ...YEAR.slice(1)];
    expect(() => buildSeries(...workbooks({ months: gap }))).toThrow(
      /month is missing/,
    );
  });
});

describe("buildThermal", () => {
  /** One combined cycle in each month, on gas, plus gas oil in December. */
  function grids({ thermal = 100, gas = 10, fuel = "GAS NATURAL" } = {}): [
    Cell[][],
    Cell[][],
    Cell[][],
  ] {
    const line = (label: string, value: number): Cell[] => [
      label,
      ...YEAR.map(() => value),
    ];
    const months: Cell[] = [null, ...YEAR.map(serial)];
    return [
      [
        months,
        line("Térmica", thermal),
        ["MES", "CENTRAL", "TECNOLOGIA", "GENERACION NETA"],
        ...YEAR.flatMap((m): Cell[][] => [
          [serial(m), "COST", "CC", 70],
          [serial(m), "COST", "TV", 30],
          [serial(m), "ARRO", "EOL", 50],
        ]),
      ],
      [
        ["MES", "CENTRAL", "TECNOLOGIA", "POTENCIA INSTALADA [MW]"],
        [serial("2026-12"), "COST", "Ciclos Combinados", 40.004],
        [serial("2026-12"), "COST", "Ciclos Combinados", 40],
        [serial("2026-12"), "COST", "Turbovapor", 20],
        [serial("2026-12"), "ARRO", "Eólica", 9],
      ],
      [
        months,
        line("GAS NATURAL", gas),
        ["GAS OIL", ...YEAR.map((_, i) => (i === 11 ? 3 : 0))],
        line("FUEL OIL", 0),
        line("CARBÓN MINERAL", 0),
        ["MES", "CENTRAL", "TECNOLOGIA", "COMBUSTIBLE", "CONSUMO"],
        ...YEAR.flatMap((m): Cell[][] => [
          [serial(m), "COST", "CC", fuel, 9],
          [serial(m), "BIOS", "BIOM", "GAS NATURAL", 1],
        ]),
        [serial("2026-12"), "COST", "CC", "GAS OIL", 3],
      ],
    ];
  }

  it("splits plants, generation and fuel, biomass left out of the plants", () => {
    const thermal = buildThermal(...grids(), YEAR);
    expect(thermal.mwh.cc).toEqual(YEAR.map(() => 70));
    expect(thermal.mwh.tv).toEqual(YEAR.map(() => 30));
    expect(thermal.centrales).toEqual({ COST: { cc: 80, tv: 20 } });
    expect(thermal.consumo.gas).toEqual(YEAR.map(() => 10));
    expect(thermal.consumo.gasoil[11]).toBe(3);
    expect(thermal.quemaron).toEqual({ COST: ["gas", "gasoil"] });
  });

  it("refuses rows that do not add up, and a fuel it does not know", () => {
    expect(() => buildThermal(...grids({ thermal: 110 }), YEAR)).toThrow(
      /thermal 2026-01: the rows add up to 100 MWh, CAMMESA says 110/,
    );
    expect(() => buildThermal(...grids({ gas: 12 }), YEAR)).toThrow(
      /GAS NATURAL 2026-01: the rows add up to 10 units, CAMMESA says 12/,
    );
    expect(() => buildThermal(...grids({ fuel: "LEÑA" }), YEAR)).toThrow(
      /unknown fuel "LEÑA"/,
    );
  });
});

describe("buildCapacity", () => {
  const row = (period: string, plant: string, mw: number): Cell[] => [
    serial(period),
    plant,
    "AGENTE",
    "CORDOBA",
    "Eólica",
    mw,
  ];
  const header = [
    "MES",
    "CENTRAL",
    "AGENTE DESCRIPCION",
    "PROVINCIA",
    "TECNOLOGIA",
    "POTENCIA INSTALADA [MW]",
  ];

  it("joins a plant's machines", () => {
    const grid = [header, row("2026-11", "A", 10.1), row("2026-11", "A", 20.2)];
    const capacity = buildCapacity(grid);
    expect(capacity.period).toBe("2026-11");
    expect(capacity.centrales.A.mw).toBe(30.3);
    expect(capacity.potencia.eolica).toBe(30.3);
  });

  it("refuses a sheet that mixes months", () => {
    expect(() =>
      buildCapacity([header, row("2026-10", "A", 1), row("2026-11", "A", 1)]),
    ).toThrow(/mixes months/);
  });
});

describe("yearlyCapacity", () => {
  const sheet = (years: number[], values: (number | null)[]): Cell[][] => [
    ["POTENCIA ANUAL INSTALADA", ...years.map(() => null)],
    ["TIPO", ...years],
    ["Eólica", ...years.map(() => 1)],
    ["Nuclear", ...values],
  ];

  it("reads one source's line by year", () => {
    expect(
      yearlyCapacity(sheet([2024, 2025], [1755, 1763.004]), "Nuclear"),
    ).toEqual([
      { anio: 2024, mw: 1755 },
      { anio: 2025, mw: 1763 },
    ]);
  });

  it("refuses a year without a value, a skipped year and a missing line", () => {
    const read = (years: number[], values: (number | null)[]) => () =>
      yearlyCapacity(sheet(years, values), "Nuclear");
    expect(read([2024, 2025], [1755, null])).toThrow(/for 2025/);
    expect(read([2023, 2025], [1755, 1763])).toThrow(/for 2024/);
    expect(() => yearlyCapacity(sheet([2025], [1]), "Solar")).toThrow(/Solar/);
  });
});

describe("commercialDates", () => {
  const day = (date: string) =>
    (Date.parse(`${date}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;
  const machine = (code: string, tech: string, date: Cell): Cell[] => [
    serial("2026-11"),
    code,
    tech,
    date,
    10,
  ];
  const sheet = (...rows: Cell[][]): Cell[][] => [
    [
      "MES",
      "CENTRAL",
      "TECNOLOGIA",
      "FECHA HABILITACIÓN COMERCIAL (desde 2019)",
      "POTENCIA INSTALADA [MW]",
    ],
    ...rows,
  ];

  it("keeps the latest date of each plant of the source", () => {
    expect(
      commercialDates(
        sheet(
          machine("BBBEO", "Eólica", day("2020-02-08")),
          machine("BBBEO", "Eólica", day("2026-10-10")),
          machine("AAAEO", "Eólica", ""),
          machine("CCCC", "Nuclear", day("2021-01-01")),
        ),
        "eolica",
      ),
    ).toEqual({ BBBEO: "2026-10-10" });
  });
});

describe("buildEmissions", () => {
  const axis = ["2026-10", "2026-11"];
  const block = (title: string, rows: [string, number][]): Cell[][] => [
    [title, null, ...axis.map(serial)],
    ...rows.map(([label, v]): Cell[] => ["u", label, v, v]),
    [null, null, null, null],
  ];
  /** The same labels in every block, as in the real sheet: 100 MWh delivered,
   * 40 of them from fuels that emitted 20 tonnes. */
  const sheet = (factor = 0.2) => [
    ...block("BALANCE OFERTA", [
      ["Térmica", 40],
      ["OFERTA TOTAL", 100],
    ]),
    ...block("GENERACION TERMICA", [
      ["GAS NATURAL", 30],
      ["FUEL OIL", 5],
      ["GAS OIL", 4],
      ["CARBON", 1],
    ]),
    ...block("EMISIONES TOTAL", [
      ["GAS NATURAL", 12e-6],
      ["FUEL OIL", 4e-6],
      ["GAS OIL", 3e-6],
      ["CARBON", 1e-6],
    ]),
    ...block("EMISIONES UNITARIO OFERTA", [
      ["OFERTA", factor],
      ["oferta residual", 0.3],
    ]),
  ];

  it("reads each line from its own block", () => {
    const e = buildEmissions(sheet(), axis);
    expect(e.factor).toEqual([200, 200]);
    expect(e.oferta).toEqual([100, 100]);
    expect(e.combustibles.gas).toEqual({ mwh: [30, 30], tco2: [12, 12] });
    expect(e.combustibles.carbon.tco2).toEqual([1, 1]);
  });

  it("refuses a factor its own fuels do not give", () => {
    expect(() => buildEmissions(sheet(0.3), axis)).toThrow(
      /emissions 2026-10: the fuels give 0.2000/,
    );
  });

  it("refuses a file without one of the months", () => {
    expect(() => buildEmissions(sheet(), [...axis, "2026-12"])).toThrow(
      /for 2026-12/,
    );
  });
});

describe("assertNewer", () => {
  it("stops an import that brings no new month", () => {
    expect(() => assertNewer("2026-11", "2026-11")).toThrow(/not published/);
    expect(() => assertNewer("2026-11", "2026-10")).toThrow();
    expect(() => assertNewer("2026-11", "2026-12")).not.toThrow();
    expect(() => assertNewer(null, "2026-11")).not.toThrow();
  });
});

it("refuses files that no longer reach back to the first stored month", () => {
  expect(() => assertKeepsHistory("2023-01", "2024-01")).toThrow(/be lost/);
  expect(() => assertKeepsHistory("2023-01", "2023-01")).not.toThrow();
  expect(() => assertKeepsHistory(null, "2024-01")).not.toThrow();
});

it("reads Excel's date serials", () => {
  expect(periodOf(44927)).toBe("2023-01");
  expect(() => periodOf("2023-01")).toThrow(/not an Excel date/);
});
