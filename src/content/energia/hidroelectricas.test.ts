import { describe, expect, it } from "vitest";
import { GENERACION_FUENTE, POTENCIA, doceMeses } from "./atlas";
import { CENTRALES } from "./centrales";
import cammesa from "./data/cammesa-centrales.json";
import registro from "./data/centrales.json";
import {
  BINACIONALES,
  HIDRO_CHICAS,
  HIDRO_GRANDES,
  HIDRO_POTENCIA_ANUAL,
  HIDROELECTRICAS,
} from "./hidroelectricas";

// Over the committed data, like `atlas.test.ts`: the list of dams and the
// atlas's totals must tell one story, whatever month they end on.

const suma = (v: readonly (number | null | undefined)[]) =>
  v.reduce<number>((s, x) => s + (x ?? 0), 0);
const grandes = HIDROELECTRICAS.filter((c) => c.grande);
const chicas = HIDROELECTRICAS.filter((c) => !c.grande);

describe("the hydro plants", () => {
  it("use every plant code once, and each plant has one address", () => {
    const codigos = HIDROELECTRICAS.flatMap((c) => c.codigos);
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(new Set(HIDROELECTRICAS.map((c) => c.id)).size).toBe(
      HIDROELECTRICAS.length,
    );
    expect(new Set(HIDROELECTRICAS.map((c) => c.nombre)).size).toBe(
      HIDROELECTRICAS.length,
    );
  });

  it("add up to the country's capacity, by size too", () => {
    expect(
      Math.abs(suma(HIDROELECTRICAS.map((c) => c.mw)) - POTENCIA.hidro),
    ).toBeLessThan(0.05);
    const ultimo = HIDRO_POTENCIA_ANUAL.at(-1);
    expect(suma(grandes.map((c) => c.mw))).toBeCloseTo(ultimo?.grandes ?? 0, 1);
    expect(suma(chicas.map((c) => c.mw))).toBeCloseTo(ultimo?.chicas ?? 0, 1);
  });

  it("add up to the country's generation, by size too", () => {
    const casi = (lista: number, pais: number, margen: number) =>
      expect(Math.abs(lista - pais) / pais).toBeLessThan(margen);
    casi(
      suma(HIDROELECTRICAS.map((c) => c.mwh12)),
      doceMeses(GENERACION_FUENTE.hidro),
      0.001,
    );
    casi(suma(grandes.map((c) => c.mwh12)), doceMeses(HIDRO_GRANDES), 0.001);
    // The machines with no capacity to their name weigh more among these.
    casi(suma(chicas.map((c) => c.mwh12)), doceMeses(HIDRO_CHICAS), 0.01);
  });

  it("keep a plant inside one province and one size", () => {
    const medidas = cammesa.centrales as Record<string, { provincia?: string }>;
    for (const { codigos, provincia } of HIDROELECTRICAS) {
      for (const codigo of codigos) {
        expect(medidas[codigo].provincia).toBe(provincia);
      }
    }
    for (const c of chicas) expect(c.mw, c.nombre).toBeLessThan(50);
  });

  it("count half of each shared dam", () => {
    // If CAMMESA changes how it counts one, the page's explanation is wrong.
    for (const { id, total } of BINACIONALES) {
      const central = HIDROELECTRICAS.find((c) => c.id === id);
      expect(central?.mw, id).toBe(total / 2);
      expect(central?.total, id).toBe(total);
    }
  });

  it("are the map's hydro plants, under the same names", () => {
    const mapa = CENTRALES.filter((c) => c.fuente === "hidro");
    expect(mapa.every((c) => c.hidro)).toBe(true);
    const enMapa = new Map(mapa.map((c) => [c.id, c]));
    const nombres = new Map(
      registro.centrales.map((c) => [c.codigo, c.nombre]),
    );
    for (const { codigos, nombre, grande } of HIDROELECTRICAS) {
      expect(nombres.get(codigos[0])).toBe(nombre);
      for (const codigo of codigos) {
        expect(enMapa.get(codigo)?.hidro?.grande, codigo).toBe(grande);
      }
    }
  });
});
