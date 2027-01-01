import { describe, expect, it } from "vitest";
import geo from "@/content/shared/departamentos-geo.json";
import {
  DETRAS,
  HASTA,
  PAISES,
  PROVINCIAS as DESARROLLO,
  SERIE_IDH,
} from "./desarrollo-humano";
import {
  ADULTOS,
  CRUCE,
  DEPARTAMENTOS_TOTAL,
  FUERA,
  GENERACIONES,
  MAPA,
  NO_ASISTEN,
  PAIS,
  PROVINCIAS,
  SERIE_ESCUELA,
} from "./educacion";
import { DEPARTAMENTOS, PROVINCIAS as PNUD } from "./idh-pnud";
import salud from "./salud-provincias.json";

// What a refresh or a table copied by hand can break without anybody noticing.

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("the education data", () => {
  it("counts the children who are not at school once", () => {
    expect(NO_ASISTEN).toBe(479_938);
    // Nobody at school is counted as having left it finished.
    expect(PAIS[9] + PAIS[10]).toBeLessThan(PAIS[8]);
  });

  it("counts university students among those who finished secondary", () => {
    // INDEC's own chart by age gives 64,6 %, 58,4 % and 38,9 % for 25-29,
    // 30-64 and 65 or more. Without the students the first would be 46 %.
    expect(GENERACIONES[0].secundario).toBeGreaterThan(63);
    expect(GENERACIONES[0].secundario).toBeLessThan(67);
    expect(ADULTOS.pais).toBeCloseTo(54.2, 1);
  });

  it("has a place on the map for every department", () => {
    const formas = geo.departamentos as Record<string, string>;
    for (const id of [...Object.keys(MAPA), ...Object.keys(DEPARTAMENTOS)])
      expect(formas, id).toHaveProperty(id);
    expect(suma(CRUCE.map((t) => t.departamentos))).toBe(DEPARTAMENTOS_TOTAL);
  });

  it("covers the 24 jurisdictions, and only Neuquén without Aprender", () => {
    expect(PROVINCIAS).toHaveLength(24);
    expect(
      PROVINCIAS.filter((p) => p.matematica === null).map((p) => p.id),
    ).toEqual(["neuquen"]);
    for (const p of PROVINCIAS) {
      expect(p.abandono, p.id).toBeGreaterThan(0);
      expect(p.analfabetismo, p.id).toBeLessThan(6);
      expect(FUERA[p.id], p.id).toBeGreaterThan(0);
    }
  });

  it("keeps the pandemic year as published", () => {
    const f = SERIE_ESCUELA.find((x) => x.anio === "2020")!;
    expect(f.abandono.pais).toBe(4.5);
  });
});

describe("the human development data", () => {
  it("ends every series in the same year", () => {
    expect(SERIE_IDH[SERIE_IDH.length - 1].anio).toBe(HASTA);
    expect(DETRAS[DETRAS.length - 1].idh).toBe(
      PAISES.find((p) => p.id === "ARG")!.idh,
    );
  });

  it("has every province within what is possible", () => {
    expect(DESARROLLO).toHaveLength(24);
    for (const p of DESARROLLO) {
      expect(p.mujeres, p.id).toBeGreaterThan(p.varones);
      expect(p.mortalidad, p.id).toBeGreaterThan(3);
      expect(p.mortalidad, p.id).toBeLessThan(20);
      expect(p.sinCobertura, p.id).toBeLessThan(60);
    }
    // INDEC swaps the codes of these two in one table.
    const por = (id: string) => DESARROLLO.find((p) => p.id === id)!;
    expect(por("tierra-del-fuego").sinCobertura).toBeLessThan(20);
    expect(por("tucuman").sinCobertura).toBeGreaterThan(30);
  });

  it("has an infant mortality rate for every province and year", () => {
    const { anios, filas } = salud.mortalidad;
    expect(anios).toEqual(anios.map((_, i) => 2000 + i));
    expect(Object.keys(filas)).toHaveLength(25);
    for (const [id, tasas] of Object.entries(filas))
      expect(tasas, id).toHaveLength(anios.length);
    // DEIS, 2025 yearbook, table 33.
    expect(filas.pais.at(-1)).toBe(8);
    expect(filas["la-rioja"].at(-1)).toBe(14.4);
  });

  it("reads UNDP's provincial index as its report prints it", () => {
    expect(PNUD[0]).toMatchObject({ id: "caba", idh: 0.877, vida: 0.872 });
    expect(PNUD[23]).toMatchObject({ id: "chaco", idh: 0.639, vida: 0.556 });
  });
});
