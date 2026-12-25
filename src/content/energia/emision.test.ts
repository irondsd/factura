import { describe, expect, it } from "vitest";
import { GENERACION, IMPORTACION, MESES } from "./atlas";
import {
  EMISIONES,
  FACTOR_MAX,
  FACTOR_OFICIAL,
  type MesEmision,
  ULTIMO_EMISION,
  VENTANAS,
  extremos,
  factorDe,
  factorPeriodo,
  kgCO2,
  mismoMes,
  ventanaDe,
  verificar,
} from "./emision";

// Over the committed data where possible, and without naming a figure that the
// next import changes. The two fixed numbers are of closed, old months.

describe("the committed series", () => {
  it("covers the same months as the rest of the atlas", () => {
    expect(EMISIONES.map(({ mes }) => mes)).toEqual(MESES);
  });

  it("divides by the energy the atlas shows: generation plus imports", () => {
    EMISIONES.forEach(({ oferta }, i) => {
      const atlas = GENERACION[i] + IMPORTACION[i];
      expect(Math.abs(oferta - atlas) / atlas).toBeLessThan(0.002);
    });
  });

  it("lists the official years in order, and combines the two margins", () => {
    FACTOR_OFICIAL.forEach((fila, i) => {
      expect(fila.anio).toBe(FACTOR_OFICIAL[0].anio + i);
      expect(fila.combinado).toBeCloseTo(
        (fila.operacion + fila.construccion) / 2,
        3,
      );
    });
  });
});

describe("a line added by hand", () => {
  const con = (cambio: Partial<MesEmision>) => [
    ...EMISIONES.slice(0, -1),
    { ...EMISIONES[ULTIMO_EMISION], ...cambio },
  ];

  it("is refused out of order, or with a factor its fuels do not give", () => {
    expect(() => verificar(con({ mes: "2031-05" }))).toThrow(/debería ser/);
    expect(() => verificar(con({ mes: "mayo" }))).toThrow(/mes inválido/);
    expect(() => verificar(con({ factor: 999 }))).toThrow(/combustibles dan/);
  });

  it("is refused with a fuel missing", () => {
    expect(() =>
      verificar(con({ gas: undefined as unknown as MesEmision["gas"] })),
    ).toThrow(/combustibles dan/);
  });
});

describe("what a bill emits", () => {
  it("multiplies the kWh by the month's grams", () => {
    expect(kgCO2(231, 161.69)).toBeCloseTo(37.35, 2);
  });

  it("splits a two-month bill evenly, and has nothing before the first", () => {
    const [a, b] = EMISIONES;
    expect(factorDe(1, 2)).toBeCloseTo((a.factor + b.factor) / 2);
    expect(factorDe(0, 2)).toBe(a.factor);
  });

  it("weighs a period by what was delivered", () => {
    expect(factorPeriodo([5])).toBeCloseTo(EMISIONES[5].factor, 1);
    const [a, b] = [0, 9].map((i) => EMISIONES[i]);
    expect(factorPeriodo([0, 9])).toBeCloseTo(
      (a.factor * a.oferta + b.factor * b.oferta) / (a.oferta + b.oferta),
      1,
    );
  });
});

describe("the windows", () => {
  it("are twelve months each, the last twelve first", () => {
    expect(VENTANAS[0].meses.at(-1)).toBe(ULTIMO_EMISION);
    for (const { meses } of VENTANAS) expect(meses).toHaveLength(12);
  });

  it("have a place for every month a reader can pick", () => {
    EMISIONES.forEach((_, i) => {
      expect(ventanaDe(i).meses).toContain(i);
    });
  });

  it("keep the calendar month when the year changes", () => {
    for (const ventana of VENTANAS) {
      const i = mismoMes(3, ventana);
      expect(ventana.meses).toContain(i);
      expect(EMISIONES[i].mes.slice(5)).toBe(EMISIONES[3].mes.slice(5));
    }
  });

  it("never go over the shared scale", () => {
    for (const ventana of VENTANAS) {
      const { min, max } = extremos(ventana);
      expect(EMISIONES[min].factor).toBeLessThanOrEqual(EMISIONES[max].factor);
      expect(EMISIONES[max].factor).toBeLessThanOrEqual(FACTOR_MAX);
    }
  });
});
