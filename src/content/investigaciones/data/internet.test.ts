import { describe, expect, it } from "vitest";
import {
  ANUAL,
  PERIODO as PERIODO_PRECIO,
  SERIE as PRECIOS,
  ULTIMO,
} from "@/content/estadisticas/data/precio-internet";
import geo from "@/content/shared/departamentos-geo.json";
import {
  ACCESOS_PAIS,
  CRUCE,
  HOGARES_CUENTA,
  MAPA_ACCESOS,
  MAPA_HOGARES,
  PERIODO,
  PROVINCIAS,
  SERIE,
} from "./internet";
import localidades from "./internet-localidades.json";

// What a refresh can break without the import noticing.

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("the internet data", () => {
  it("adds up to the national series", () => {
    const ultimo = SERIE[SERIE.length - 1];
    expect(ultimo.periodo).toBe(PERIODO);
    expect(ACCESOS_PAIS[0]).toBe(ultimo.total);
    expect(suma(ACCESOS_PAIS.slice(1, 7))).toBe(ACCESOS_PAIS[0]);
    const pueblos = (localidades as unknown as (string | number)[][]).filter(
      (l) => l[1] !== "*",
    );
    // What is missing is the rows that only say the province.
    const enPueblos = suma(pueblos.map((l) => Number(l[3])));
    expect(enPueblos).toBeLessThanOrEqual(ACCESOS_PAIS[0]);
    expect(enPueblos / ACCESOS_PAIS[0]).toBeGreaterThan(0.95);
  });

  it("splits every home in three", () => {
    expect(suma(HOGARES_CUENTA.slice(1))).toBe(HOGARES_CUENTA[0]);
  });

  it("has a place on the map for every row, and the City as published", () => {
    const formas = geo.departamentos as Record<string, string>;
    for (const id of [
      ...Object.keys(MAPA_ACCESOS).filter((k) => k !== "02"),
      ...Object.keys(MAPA_HOGARES),
    ]) {
      expect(formas, id).toHaveProperty(id);
    }
    // ENACOM only by city; the census by comuna.
    expect(MAPA_ACCESOS).toHaveProperty("02");
    expect(MAPA_ACCESOS).not.toHaveProperty("02007");
    expect(MAPA_HOGARES).toHaveProperty("02007");
  });

  it("covers the 24 jurisdictions with every measure", () => {
    expect(PROVINCIAS).toHaveLength(24);
    for (const p of PROVINCIAS) {
      for (const v of [p.fibra, p.satelite, p.rapidas, p.medida]) {
        expect(v, p.nombre).toBeGreaterThan(0);
      }
    }
  });

  it("puts every department in one group of the census cross", () => {
    // 512 with connections, and the City whole.
    expect(suma(CRUCE.map((t) => t.departamentos))).toBe(
      Object.keys(MAPA_ACCESOS).length,
    );
    expect(suma(CRUCE.map((t) => t.hogares))).toBe(HOGARES_CUENTA[0]);
  });

  it("states the price in pesos of the quarter the pages name", () => {
    expect(PERIODO_PRECIO).toBe(PERIODO);
    expect(ULTIMO.real).toBeCloseTo(ULTIMO.nominal, 6);
    expect(ANUAL[0]).toBe(ULTIMO);
    // A change of unit in ENACOM's file would move this by a thousand.
    expect(ULTIMO.nominal).toBeGreaterThan(5_000);
    expect(ULTIMO.nominal).toBeLessThan(500_000);
    expect(PRECIOS[0].periodo).toBe("2017Q1");
  });
});
