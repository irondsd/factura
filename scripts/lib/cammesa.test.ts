import { describe, expect, it } from "vitest";
import { assertNewer, buildCapacity, buildSeries, periodOf } from "./cammesa";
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
}: {
  months?: string[];
  demandTotal?: number;
  generationTotal?: number;
  province?: string;
  technology?: string;
  generationMonths?: string[];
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
      /demand 2026-01: provinces add up to 150 MWh, CAMMESA says 151/,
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

describe("assertNewer", () => {
  it("stops an import that brings no new month", () => {
    expect(() => assertNewer("2026-11", "2026-11")).toThrow(/not published/);
    expect(() => assertNewer("2026-11", "2026-10")).toThrow();
    expect(() => assertNewer("2026-11", "2026-12")).not.toThrow();
    expect(() => assertNewer(null, "2026-11")).not.toThrow();
  });
});

it("reads Excel's date serials", () => {
  expect(periodOf(44927)).toBe("2023-01");
  expect(() => periodOf("2023-01")).toThrow(/not an Excel date/);
});
