import { describe, expect, it } from "vitest";
import {
  appendSaleReport,
  type SaleReport,
  type SaleSeries,
} from "./venta-informe";

const SIZES = ["amb1", "amb2", "amb3"] as const;
const bySize = <T>(value: () => T) =>
  Object.fromEntries(SIZES.map((s) => [s, value()])) as Record<
    (typeof SIZES)[number],
    T
  >;

const data = (): SaleSeries => ({
  periods: ["2025Q3", "2025Q4", "2026Q1", "2026Q2"],
  ciudad: bySize(() => [2000, 2010, 2020, 2030]),
  barrios: {
    boedo: bySize(() => [1000, 1010, 1020, 1030]),
    versalles: bySize(() => [null, null, null, null]),
  },
  comunas: { "5": bySize(() => [1500, 1510, 1520, 1530]) },
});

const report = (period = "2026Q3", boedo = 1050): SaleReport => ({
  dataset: "venta-caba",
  period,
  report: "test",
  url: "https://example.com",
  sizes: bySize(() => ({
    ciudad: [2100, 5] as const,
    comunas: { "5": 1540 },
    barrios: { boedo: [boedo, 5] as const },
  })),
});

describe("appendSaleReport", () => {
  it("appends the quarter and leaves unlisted barrios unpublished", () => {
    const out = appendSaleReport(data(), report())!;
    expect(out.periods.at(-1)).toBe("2026Q3");
    expect(out.ciudad.amb2).toEqual([2000, 2010, 2020, 2030, 2100]);
    expect(out.barrios.boedo.amb1.at(-1)).toBe(1050);
    expect(out.barrios.versalles.amb1).toHaveLength(5);
    expect(out.barrios.versalles.amb1.at(-1)).toBeNull();
    expect(out.comunas["5"].amb3.at(-1)).toBe(1540);
  });

  it("yields to the spreadsheets once they cover the quarter", () => {
    expect(appendSaleReport(data(), report("2026Q2"))).toBeNull();
  });

  it("refuses a gap between the spreadsheets and the report", () => {
    expect(() => appendSaleReport(data(), report("2026Q4"))).toThrow(
      /expected 2026Q3/,
    );
  });

  it("refuses a price that contradicts its printed change", () => {
    expect(() => appendSaleReport(data(), report("2026Q3", 1500))).toThrow(
      /amb1 boedo/,
    );
  });
});
