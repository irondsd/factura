import { describe, expect, it } from "vitest";
import {
  GENERACION_FUENTE,
  MESES,
  POTENCIA,
  doceMeses,
  generacionProvinciaFuente,
} from "./atlas";
import { CENTRALES } from "./centrales";
import {
  NUCLEARES,
  NUCLEAR_CAMBIOS,
  NUCLEAR_MESES,
  NUCLEAR_MW,
  NUCLEAR_MWH12,
  NUCLEAR_POTENCIA_ANUAL,
  hogaresEquivalentes,
} from "./nucleares";

// Over the committed data, like `atlas.test.ts`: the plants' file and the
// atlas's own must tell one story, whatever month they end on.

describe("the nuclear plants", () => {
  it("cover the atlas's months and add up to its nuclear generation", () => {
    expect(NUCLEAR_MESES).toEqual(MESES);
    MESES.forEach((_, i) => {
      const suma = NUCLEARES.reduce((s, c) => s + c.mwh[i], 0);
      expect(Math.abs(suma - GENERACION_FUENTE.nuclear[i])).toBeLessThan(3);
    });
    expect(
      Math.abs(NUCLEAR_MWH12 - doceMeses(GENERACION_FUENTE.nuclear)),
    ).toBeLessThan(36);
  });

  it("puts Embalse alone in Córdoba", () => {
    const embalse = NUCLEARES.find((c) => c.id === "embalse");
    expect(embalse?.mwh).toEqual(
      generacionProvinciaFuente("cordoba", "nuclear"),
    );
  });

  it("agrees with the installed capacity by source and by year", () => {
    expect(NUCLEAR_MW).toBeCloseTo(POTENCIA.nuclear, 2);
    expect(NUCLEAR_POTENCIA_ANUAL.at(-1)?.mw).toBe(POTENCIA.nuclear);
    expect(NUCLEAR_CAMBIOS[0]).toBe(NUCLEAR_POTENCIA_ANUAL[0]);
    expect(NUCLEAR_CAMBIOS.at(-1)?.mw).toBe(POTENCIA.nuclear);
  });

  it("are the map's nuclear plants, with the same figures", () => {
    const mapa = CENTRALES.filter((c) => c.fuente === "nuclear");
    expect(mapa.map((c) => c.id).sort()).toEqual(
      NUCLEARES.map((c) => c.codigo).sort(),
    );
    for (const central of NUCLEARES) {
      const punto = mapa.find((c) => c.id === central.codigo);
      expect(punto?.mw).toBe(central.mw);
      // Zero included: a stopped plant is measured.
      expect(Math.abs((punto?.mwh12 ?? NaN) - central.mwh12)).toBeLessThan(12);
    }
  });

  it("share a site in Atucha and not in Embalse", () => {
    const sitio = (id: string) => CENTRALES.find((c) => c.id === id)?.sitio;
    expect(sitio("ATUC")).toBeDefined();
    expect(sitio("ATUC")).toBe(sitio("ATU2"));
    expect(sitio("EMBA")).toBeUndefined();
  });
});

it("turns a year of generation into homes", () => {
  // 2.772 MWh a year is a thousand homes of 231 kWh a month.
  expect(hogaresEquivalentes(2772, 231)).toBeCloseTo(1000);
  expect(hogaresEquivalentes(2772, 0)).toBe(0);
});
