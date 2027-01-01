import { describe, expect, it } from "vitest";
import {
  CONSUMO,
  CONSUMO_ORDENADO,
  CONSUMO_PAIS,
  CONSUMO_RECIENTE,
  ESTACION,
  INDICE_PAIS,
  REFERENCIAS,
} from "./consumo";
import { diferencia, esperado, periodo } from "./consumo-calculo";

describe("billed consumption per home", () => {
  it("has the 24 jurisdictions and withholds the two nobody reported", () => {
    expect(CONSUMO).toHaveLength(24);
    expect(CONSUMO.filter((c) => c.kwhMes === null).map((c) => c.id)).toEqual([
      "corrientes",
      "formosa",
    ]);
  });

  it("is a home's monthly kWh, not a person's or a year's", () => {
    for (const { kwhMes } of [
      { kwhMes: CONSUMO_PAIS },
      CONSUMO_RECIENTE.edenor,
      CONSUMO_RECIENTE.caba,
      ...CONSUMO_ORDENADO,
    ]) {
      expect(kwhMes).toBeGreaterThan(150);
      expect(kwhMes).toBeLessThan(450);
    }
    expect(CONSUMO_PAIS).toBeGreaterThan(CONSUMO_ORDENADO.at(-1)!.kwhMes);
    expect(CONSUMO_PAIS).toBeLessThan(CONSUMO_ORDENADO[0].kwhMes);
  });
});

describe("the shape of the year", () => {
  it("averages one over the twelve months, everywhere", () => {
    for (const indice of [INDICE_PAIS, ...ESTACION.map((e) => e.indice)]) {
      expect(indice).toHaveLength(12);
      expect(indice.reduce((s, v) => s + v, 0) / 12).toBeCloseTo(1, 10);
    }
  });

  it("gives the City the province's and Tierra del Fuego none", () => {
    const de = (id: string) => REFERENCIAS.find((r) => r.id === id)!.indice;
    expect(de("caba")).toBe(de("buenos-aires"));
    expect(de("tierra-del-fuego")).toBeNull();
    expect(REFERENCIAS.filter((r) => r.indice === null)).toHaveLength(1);
  });
});

describe("the comparison", () => {
  const indice = [1.5, 1.2, 1, 0.8, 0.8, 0.9, 1, 0.9, 0.8, 0.9, 1, 1.2];

  it("takes the average to the bill's month", () => {
    expect(esperado(200, indice, 0, 1)).toBeCloseTo(300);
    expect(esperado(200, null, 0, 1)).toBe(200);
  });

  it("adds the month before for a bill of two, December for January", () => {
    expect(esperado(200, indice, 0, 2)).toBeCloseTo(540);
    expect(esperado(200, null, 5, 2)).toBe(400);
    expect(periodo(0, 2)).toBe("diciembre y enero");
    expect(periodo(6, 1)).toBe("julio");
  });

  it("says how far the bill is", () => {
    expect(diferencia(330, 300)).toBeCloseTo(10);
    expect(diferencia(150, 300)).toBeCloseTo(-50);
  });
});
