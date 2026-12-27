import { describe, expect, it } from "vitest";
import { GENERACION_FUENTE, POTENCIA, doceMeses } from "./atlas";
import { CENTRALES } from "./centrales";
import cammesa from "./data/cammesa-centrales.json";
import {
  EOLICA_MW,
  EOLICA_POTENCIA_ANUAL,
  EOLICOS,
  eolicoPorCodigo,
} from "./eolicos";

// Over the committed data, like `atlas.test.ts`: the list of farms and the
// atlas's totals must tell one story, whatever month they end on.

describe("the wind farms", () => {
  it("use every plant code once, and each farm has one address", () => {
    const codigos = EOLICOS.flatMap((p) => p.codigos);
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(new Set(EOLICOS.map((p) => p.id)).size).toBe(EOLICOS.length);
    expect(new Set(EOLICOS.map((p) => p.nombre)).size).toBe(EOLICOS.length);
  });

  it("keep a farm inside one province", () => {
    const medidas = cammesa.centrales as Record<
      string,
      { provincia?: string } | undefined
    >;
    for (const parque of EOLICOS) {
      for (const codigo of parque.codigos) {
        const provincia = medidas[codigo]?.provincia;
        if (provincia) expect(provincia).toBe(parque.provincia);
      }
    }
  });

  it("add up to the country's wind capacity and generation", () => {
    expect(Math.abs(EOLICA_MW - POTENCIA.eolica)).toBeLessThan(0.05);
    const mwh = EOLICOS.reduce((s, p) => s + p.mwh12, 0);
    const pais = doceMeses(GENERACION_FUENTE.eolica);
    expect(Math.abs(mwh - pais) / pais).toBeLessThan(0.0005);
  });

  it("agree with the capacity by year", () => {
    expect(
      Math.abs((EOLICA_POTENCIA_ANUAL.at(-1)?.mw ?? 0) - POTENCIA.eolica),
    ).toBeLessThan(0.05);
    // A farm cannot have started in a year that added less than nothing.
    const mw = (anio: number) =>
      EOLICA_POTENCIA_ANUAL.find((f) => f.anio === anio)?.mw ?? 0;
    for (const { desde, nombre } of EOLICOS) {
      expect(mw(desde), `${nombre}, ${desde}`).toBeGreaterThan(mw(desde - 1));
    }
  });

  it("are the map's wind plants", () => {
    const mapa = CENTRALES.filter((c) => c.fuente === "eolica");
    for (const central of mapa) {
      expect(central.parque?.nombre).toBe(eolicoPorCodigo(central.id)?.nombre);
    }
    const suma = (v: readonly (number | null | undefined)[]) =>
      v.reduce<number>((s, x) => s + (x ?? 0), 0);
    // No farm missing from the map, and none counted twice on it.
    expect(suma(mapa.map((c) => c.mw))).toBeCloseTo(EOLICA_MW, 1);
    expect(suma(mapa.map((c) => c.mwh12))).toBe(
      suma(EOLICOS.map((p) => p.mwh12)),
    );
  });
});
