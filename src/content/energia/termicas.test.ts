import { describe, expect, it } from "vitest";
import { GENERACION_FUENTE, MESES, POTENCIA, doceMeses } from "./atlas";
import { CENTRALES } from "./centrales";
import { COMBUSTIBLES, EMISIONES } from "./emision";
import { TERMICAS } from "./fuentes";
import {
  CENTRALES_TERMICAS,
  CONSUMO,
  TERMICA_MWH,
  TERMICA_POTENCIA_ANUAL,
} from "./termicas";

// Over the committed data, like `hidroelectricas.test.ts`: the list, the kinds
// of machine and the fuels must tell one story, whatever month they end on.

const suma = (v: readonly (number | null | undefined)[]) =>
  v.reduce<number>((s, x) => s + (x ?? 0), 0);

describe("the thermal plants", () => {
  it("have one name each", () => {
    const nombres = CENTRALES_TERMICAS.map((c) => c.nombre);
    expect(nombres.filter((n, i) => nombres.indexOf(n) !== i)).toEqual([]);
  });

  it("add up to the country's capacity, by kind of machine too", () => {
    expect(
      Math.abs(suma(CENTRALES_TERMICAS.map((c) => c.mw)) - POTENCIA.termica),
    ).toBeLessThan(0.05);
    const ultimo = TERMICA_POTENCIA_ANUAL.at(-1);
    for (const t of TERMICAS) {
      expect(suma(CENTRALES_TERMICAS.map((c) => c.mwPor[t])), t).toBeCloseTo(
        ultimo?.[t] ?? 0,
        1,
      );
    }
  });

  it("generate what the country's thermal series says", () => {
    MESES.forEach((mes, i) => {
      const porTecnologia = suma(TERMICAS.map((t) => TERMICA_MWH[t][i]));
      // Every series is rounded to the MWh on its own.
      expect(
        Math.abs(porTecnologia - GENERACION_FUENTE.termica[i]),
        mes,
      ).toBeLessThan(20);
    });
    // The list is short of the factories that have no capacity to their name.
    const lista = suma(CENTRALES_TERMICAS.map((c) => c.mwh12));
    const pais = doceMeses(GENERACION_FUENTE.termica);
    expect(lista).toBeLessThan(pais);
    expect(lista / pais).toBeGreaterThan(0.9);
  });

  it("burn what they generate with", () => {
    // Two files of CAMMESA's: the fuels' MWh are the thermal generation, and a
    // month with MWh of a fuel is a month in which some of it was burned.
    EMISIONES.forEach((fila, i) => {
      const mwh = suma(COMBUSTIBLES.map((c) => fila[c].mwh));
      const termica = GENERACION_FUENTE.termica[i];
      expect(Math.abs(mwh - termica) / termica, fila.mes).toBeLessThan(0.01);
      for (const c of COMBUSTIBLES) {
        if (fila[c].mwh > 1000) {
          expect(CONSUMO[c][i], `${c} ${fila.mes}`).toBeGreaterThan(0);
        }
      }
    });
  });

  it("are all on the map, with their kinds of machine", () => {
    const mapa = new Map(
      CENTRALES.filter((c) => c.fuente === "termica").map((c) => [c.id, c]),
    );
    for (const { id, nombre, mw, tecnologias } of CENTRALES_TERMICAS) {
      const punto = mapa.get(id);
      expect(punto, id).toMatchObject({ nombre, mw });
      expect(punto?.termica?.tecnologias).toEqual(tecnologias);
    }
    for (const c of mapa.values()) {
      expect(c.termica?.tecnologias.length, c.nombre).toBeGreaterThan(0);
    }
  });
});
