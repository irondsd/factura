import { describe, expect, it } from "vitest";
import {
  ZOOM_MAX,
  acercarEn,
  encajar,
  encuadrar,
  factorRueda,
  interpolar,
  limitar,
  nombreSitio,
  type Punto,
  type Vista,
} from "./vista";

const mapa = { w: 2000, h: 4000 };
const pane = { w: 600, h: 700 };
const reposo = encajar(pane, mapa);

/** The place on the map under a pixel of the pane. */
const lugar = (v: Vista, p: Punto) => ({
  x: (p.x - v.x) / v.k,
  y: (p.y - v.y) / v.k,
});

it("rests with the whole country in view and centred", () => {
  expect(mapa.h * reposo.k).toBeLessThan(pane.h);
  expect(reposo.x * 2 + mapa.w * reposo.k).toBeCloseTo(pane.w);
  expect(limitar(reposo, pane, mapa)).toEqual(reposo);
});

describe("zooming", () => {
  const cursor = { x: 210, y: 420 };

  it("keeps the place under the cursor under the cursor, all the way", () => {
    const desde = limitar(acercarEn(reposo, reposo.k * 4, cursor), pane, mapa);
    const hasta = acercarEn(desde, desde.k * 3, cursor);
    const fijo = lugar(desde, cursor);
    for (const t of [0.1, 0.5, 0.9, 1]) {
      const en = lugar(interpolar(desde, hasta, t), cursor);
      expect(en.x).toBeCloseTo(fijo.x, 6);
      expect(en.y).toBeCloseTo(fijo.y, 6);
    }
  });

  it("stops at both ends", () => {
    const lejos = limitar({ ...reposo, k: reposo.k / 9 }, pane, mapa);
    expect(lejos.k).toBeCloseTo(reposo.k);
    expect(lejos.x).toBeCloseTo(reposo.x);
    const cerca = limitar({ ...reposo, k: reposo.k * 999 }, pane, mapa);
    expect(cerca.k).toBeCloseTo(reposo.k * ZOOM_MAX);
  });
});

it("never lets the map be dragged out of the pane", () => {
  const k = reposo.k * 6;
  for (const [x, y] of [
    [1e6, 1e6],
    [-1e6, -1e6],
  ]) {
    const centro = lugar(limitar({ k, x, y }, pane, mapa), {
      x: pane.w / 2,
      y: pane.h / 2,
    });
    expect(centro.x).toBeGreaterThanOrEqual(-1e-6);
    expect(centro.x).toBeLessThanOrEqual(mapa.w + 1e-6);
    expect(centro.y).toBeGreaterThanOrEqual(-1e-6);
    expect(centro.y).toBeLessThanOrEqual(mapa.h + 1e-6);
  }
});

it("frames a province in the middle of the pane", () => {
  const v = encuadrar([800, 1800, 1200, 2200], pane, mapa);
  const centro = lugar(v, { x: pane.w / 2, y: pane.h / 2 });
  expect(centro.x).toBeCloseTo(1000);
  expect(centro.y).toBeCloseTo(2000);
  expect(400 * v.k).toBeLessThan(pane.w);
});

describe("factorRueda", () => {
  const rueda = (deltaY: number, extra = {}) =>
    factorRueda({ deltaY, deltaMode: 0, ctrlKey: false, ...extra });

  it("zooms in rolling up, out rolling down, and one undoes the other", () => {
    expect(rueda(-100)).toBeGreaterThan(1);
    expect(rueda(-100) * rueda(100)).toBeCloseTo(1);
  });

  it("reads a mouse in lines and in pixels alike", () => {
    expect(rueda(-3, { deltaMode: 1 })).toBeCloseTo(rueda(-99));
  });

  it("does not leap on a free-spinning wheel", () => {
    expect(rueda(-5000)).toBeLessThan(2);
  });

  it("answers a trackpad pinch, whose deltas are small", () => {
    expect(rueda(-10, { ctrlKey: true })).toBeGreaterThan(rueda(-10));
  });
});

it("names the plants of one site once", () => {
  expect(nombreSitio(["Embalse"], "es")).toBe("Embalse");
  expect(nombreSitio(["Atucha II", "Atucha I"], "es")).toBe("Atucha I y II");
  expect(nombreSitio(["Atucha I", "Atucha II"], "en")).toBe("Atucha I and II");
  expect(nombreSitio(["Tucumán", "El Bracho"], "es")).toBe(
    "El Bracho y Tucumán",
  );
  expect(nombreSitio(["Ullum", "Ullum 4"], "es")).toBe("Ullum y Ullum 4");
});
