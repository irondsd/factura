import { expect, it } from "vitest";
import { hogaresEquivalentes } from "./hogares";

it("turns a year of generation into homes", () => {
  // 2.772 MWh a year is a thousand homes of 231 kWh a month.
  expect(hogaresEquivalentes(2772, 231)).toBeCloseTo(1000);
  expect(hogaresEquivalentes(2772, 0)).toBe(0);
});
