import { describe, expect, it } from "vitest";
import { GENERACION_FUENTE, POTENCIA, doceMeses } from "./atlas";
import { CENTRALES } from "./centrales";
import cammesa from "./data/cammesa-centrales.json";
import {
  SOLAR_MW,
  SOLAR_POTENCIA_ANUAL,
  SOLARES,
  solarPorCodigo,
} from "./solares";

// Over the committed data, like `eolicos.test.ts`.

describe("the solar farms", () => {
  it("use every plant code once, and each farm has one address", () => {
    const codigos = SOLARES.flatMap((p) => p.codigos);
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(new Set(SOLARES.map((p) => p.id)).size).toBe(SOLARES.length);
    expect(new Set(SOLARES.map((p) => p.nombre)).size).toBe(SOLARES.length);
  });

  it("keep a farm inside one province", () => {
    const medidas = cammesa.centrales as Record<
      string,
      { provincia?: string } | undefined
    >;
    for (const parque of SOLARES) {
      for (const codigo of parque.codigos) {
        const provincia = medidas[codigo]?.provincia;
        if (provincia) expect(provincia).toBe(parque.provincia);
      }
    }
  });

  it("add up to the country's solar capacity and generation", () => {
    expect(Math.abs(SOLAR_MW - POTENCIA.solar)).toBeLessThan(0.05);
    const mwh = SOLARES.reduce((s, p) => s + p.mwh12, 0);
    const pais = doceMeses(GENERACION_FUENTE.solar);
    // Short by what plants without capacity yet generate while being tested.
    expect(pais - mwh).toBeGreaterThanOrEqual(0);
    expect((pais - mwh) / pais).toBeLessThan(0.005);
  });

  it("agree with the capacity by year", () => {
    expect(
      Math.abs((SOLAR_POTENCIA_ANUAL.at(-1)?.mw ?? 0) - POTENCIA.solar),
    ).toBeLessThan(0.05);
    // A farm cannot have started in a year that added nothing.
    const mw = (anio: number) =>
      SOLAR_POTENCIA_ANUAL.find((f) => f.anio === anio)?.mw ?? 0;
    for (const { desde, nombre } of SOLARES) {
      expect(mw(desde), `${nombre}, ${desde}`).toBeGreaterThan(mw(desde - 1));
    }
  });

  it("are the map's solar plants, none missing and none twice", () => {
    const mapa = CENTRALES.filter((c) => c.fuente === "solar");
    for (const central of mapa) {
      expect(central.parque?.id).toBe(solarPorCodigo(central.id)?.id);
    }
    const suya = mapa.filter((c) => c.parque);
    expect(suya.map((c) => c.id).sort()).toEqual(
      SOLARES.flatMap((p) => p.codigos).sort(),
    );
    const mw = suya.reduce((s, c) => s + (c.mw ?? 0), 0);
    expect(mw).toBeCloseTo(SOLAR_MW, 1);
  });
});
