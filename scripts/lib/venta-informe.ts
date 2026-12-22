import { fromOrdinal, ordinal } from "./quarters";

/**
 * A quarter of the CABA sale series read from IDECBA's PDF report instead of
 * its spreadsheets.
 *
 * The report and the spreadsheets come out of the same tabulation, but the
 * spreadsheets can lag it by weeks: the 2026Q3 report was published on
 * 27/11/2026 while the six tables still ended in 2026Q2. The report's tables
 * are transcribed into `scripts/data/venta-caba-informe.json` and appended only
 * while they are exactly one quarter ahead. Once the spreadsheets include the
 * quarter they win, because they carry decimals and later revisions.
 *
 * The report prints each price with its year-on-year change. Recomputing that
 * change against the spreadsheet's own figure from a year earlier checks the
 * transcription and the pairing of every barrio with its row.
 */
export type SizeId = "amb1" | "amb2" | "amb3";
type Cell = readonly [price: number, yoy: number];

export type SaleReport = {
  dataset: string;
  period: string;
  report: string;
  url: string;
  sizes: Record<
    SizeId,
    {
      ciudad: Cell;
      comunas: Record<string, number | null>;
      barrios: Record<string, Cell>;
    }
  >;
};

type Series = (number | null)[];

export type SaleSeries = {
  periods: string[];
  ciudad: Record<string, Series>;
  barrios: Record<string, Record<string, Series>>;
  comunas: Record<string, Record<string, Series>>;
};

/** Points of year-on-year change. Whole-dollar prices and a one-decimal
 * percentage cannot legitimately drift further apart than this. */
const YOY_TOLERANCE = 0.15;

/** `data` with the report's quarter appended, or `null` when the spreadsheets
 * already cover it. Throws on a gap, an unknown region or a figure that
 * contradicts its own printed change. */
export function appendSaleReport(
  data: SaleSeries,
  report: SaleReport,
): SaleSeries | null {
  if (data.periods.includes(report.period)) return null;
  const last = data.periods.at(-1)!;
  if (ordinal(report.period) !== ordinal(last) + 1) {
    throw new Error(
      `venta-caba: the report covers ${report.period} but the spreadsheets end in ${last}; expected ${fromOrdinal(ordinal(last) + 1)}`,
    );
  }

  const yearBefore = data.periods.length - 4;
  const check = (where: string, cell: Cell, series: Series): number => {
    const [price, yoy] = cell;
    const before = series[yearBefore];
    if (before === null || before === undefined) {
      throw new Error(`${where}: prints a change but has no price a year ago`);
    }
    const computed = (price / before - 1) * 100;
    if (Math.abs(computed - yoy) > YOY_TOLERANCE) {
      throw new Error(
        `${where}: ${price} is ${computed.toFixed(1)} % on a year ago (${before}), the report prints ${yoy} %`,
      );
    }
    return price;
  };

  const out: SaleSeries = {
    periods: [...data.periods, report.period],
    ciudad: {},
    barrios: {},
    comunas: {},
  };
  for (const [size, table] of Object.entries(report.sizes)) {
    out.ciudad[size] = [
      ...data.ciudad[size],
      check(`${size} ciudad`, table.ciudad, data.ciudad[size]),
    ];
    for (const id of Object.keys(table.barrios)) {
      if (!data.barrios[id]) throw new Error(`${size}: unknown barrio "${id}"`);
    }
    for (const [id, series] of Object.entries(data.barrios)) {
      const cell = table.barrios[id];
      (out.barrios[id] ??= {})[size] = [
        ...series[size],
        cell ? check(`${size} ${id}`, cell, series[size]) : null,
      ];
    }
    for (const [id, series] of Object.entries(data.comunas)) {
      const value = table.comunas[id];
      if (value === undefined) throw new Error(`${size}: no comuna ${id}`);
      (out.comunas[id] ??= {})[size] = [...series[size], value];
    }
  }
  return out;
}
