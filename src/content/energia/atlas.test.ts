import { describe, expect, it } from "vitest";
import en from "@/i18n/dictionaries/en.json";
import es from "@/i18n/dictionaries/es.json";
import {
  DEMANDA,
  GENERACION,
  MESES,
  MEZCLA,
  RENOVABLE_CON_HIDRO_PCT,
  RENOVABLE_LEY_PCT,
  TABLA_PROVINCIAS,
  claseDe,
  demandaProvincia,
  doceMeses,
  generacionProvincia,
  valorProvincia,
} from "./atlas";
import { CENTRALES } from "./centrales";
import { PROVINCIA_IDS, SIN_DATOS } from "./provincias";
import { valoresAtlas } from "./textos";

// These run over the committed data, so a monthly import that breaks one of
// them is stopped by the suite and not by a reader. Nothing here names a figure
// that next month will change.

describe("the imported series", () => {
  it("has every month, and a value for each", () => {
    expect(MESES[0]).toBe("2023-01");
    for (const id of PROVINCIA_IDS.filter((p) => p !== SIN_DATOS)) {
      expect(demandaProvincia(id)).toHaveLength(MESES.length);
      expect(Math.min(...demandaProvincia(id))).toBeGreaterThan(0);
    }
  });

  it("adds up from the provinces to the country", () => {
    const suma = (serie: (typeof PROVINCIA_IDS)[number][], i: number) => ({
      demanda: serie.reduce((s, id) => s + (demandaProvincia(id)[i] ?? 0), 0),
      generacion: serie.reduce(
        (s, id) => s + (generacionProvincia(id)[i] ?? 0),
        0,
      ),
    });
    const con = PROVINCIA_IDS.filter((p) => p !== SIN_DATOS);
    MESES.forEach((_, i) => {
      const { demanda, generacion } = suma(con, i);
      // Whole MWh either side, so only rounding may separate them.
      expect(Math.abs(demanda - DEMANDA[i])).toBeLessThan(60);
      expect(Math.abs(generacion - GENERACION[i])).toBeLessThan(60);
    });
  });

  it("splits generation into shares of one whole", () => {
    expect(MEZCLA.reduce((s, fila) => s + fila.pct, 0)).toBeCloseTo(100);
    expect(MEZCLA.reduce((s, fila) => s + fila.mwh, 0)).toBeCloseTo(
      doceMeses(GENERACION),
    );
  });

  it("keeps the two meanings of renewable apart", () => {
    expect(RENOVABLE_LEY_PCT).toBeLessThan(RENOVABLE_CON_HIDRO_PCT);
  });
});

describe("what the map colours", () => {
  it("has nothing to say about Tierra del Fuego", () => {
    expect(valorProvincia(SIN_DATOS, "demanda", 0)).toBeNull();
    expect(TABLA_PROVINCIAS.some((fila) => fila.id === SIN_DATOS)).toBe(false);
  });

  it("puts a value on its class edge in the class above", () => {
    expect([49, 50, 1200].map((v) => claseDe(v, [50, 150, 1200]))).toEqual([
      0, 1, 3,
    ]);
  });
});

it("lists each plant once", () => {
  expect(new Set(CENTRALES.map((c) => c.id)).size).toBe(CENTRALES.length);
});

describe("the prose", () => {
  /** Filled in by the component that prints the sentence. */
  const LOCALES = new Set([
    "mes",
    "lista",
    "cammesa",
    "registro",
    "licencia",
    "url",
    "estado",
    "fecha",
    "parque",
    "potencia",
  ]);
  const textos = (nodo: unknown): string[] =>
    typeof nodo === "string"
      ? [nodo]
      : nodo && typeof nodo === "object"
        ? Object.values(nodo).flatMap(textos)
        : [];

  it.each([
    ["es", es],
    ["en", en],
  ] as const)("names only values that exist (%s)", (locale, dict) => {
    const valores = valoresAtlas(locale);
    const pedidos = textos(dict.atlas).flatMap((texto) =>
      [...texto.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
    );
    expect(pedidos.length).toBeGreaterThan(20);
    expect(pedidos.filter((p) => !(p in valores) && !LOCALES.has(p))).toEqual(
      [],
    );
    for (const valor of Object.values(valores)) {
      expect(valor).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});
