import { describe, expect, it } from "vitest";
import { acercar, cajaDe, limitar, mover, SIN_ZOOM } from "./zoom";

const caja = cajaDe("-36 -36 600 1200");

describe("map zoom", () => {
  it("keeps the place under the pointer where it is", () => {
    const p = { x: 200, y: 300 };
    const una = acercar(SIN_ZOOM, 3, p, caja, 16);
    expect(una.k).toBe(3);
    expect(p.x * una.k + una.x).toBeCloseTo(p.x);
    expect(p.y * una.k + una.y).toBeCloseTo(p.y);

    // The second step starts from a moved drawing.
    const antes = (p.x - una.x) / una.k;
    const dos = acercar(una, 2, p, caja, 16);
    expect(antes * dos.k + dos.x).toBeCloseTo(p.x);
  });

  it("stops at both ends", () => {
    expect(acercar(SIN_ZOOM, 1000, { x: 0, y: 0 }, caja, 16).k).toBe(16);
    const lejos = acercar(SIN_ZOOM, 4, { x: 500, y: 1100 }, caja, 16);
    expect(acercar(lejos, 0.01, { x: 10, y: 10 }, caja, 16)).toEqual(SIN_ZOOM);
  });

  it("does not let the drawing leave its box", () => {
    const z = acercar(SIN_ZOOM, 2, { x: 264, y: 564 }, caja, 16);
    const izquierda = mover(z, 1e6, 1e6, caja);
    expect(caja.x * 2 + izquierda.x).toBeCloseTo(caja.x);
    expect(caja.y * 2 + izquierda.y).toBeCloseTo(caja.y);
    const derecha = mover(z, -1e6, -1e6, caja);
    expect((caja.x + caja.w) * 2 + derecha.x).toBeCloseTo(caja.x + caja.w);
    expect(limitar({ k: 1, x: 50, y: 50 }, caja)).toEqual(SIN_ZOOM);
  });
});
