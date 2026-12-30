// The arithmetic of a zoomed map, apart from the gestures that drive it.
//
// A zoom is what the drawing's `<g>` carries: scaled by `k`, then moved by
// `x, y`, in the units of the viewBox. The box itself never changes, so the
// figure keeps its size on the page however far in the reader goes.
//
// Zooming about a point and reading the wheel are the energy atlas's own
// functions, so that a notch is worth the same on every map of the site.

import { acercarEn, type Punto } from "@/components/energia/vista";

export { factorRueda } from "@/components/energia/vista";
export type { Punto };

export type Zoom = { k: number; x: number; y: number };
export type Caja = { x: number; y: number; w: number; h: number };

export const SIN_ZOOM: Zoom = { k: 1, x: 0, y: 0 };

/** How far in a map goes. The country's departments need all of it for a
 * partido of the Gran Buenos Aires to fill a phone; on two dozen provinces the
 * same distance would leave one flat colour on the screen. */
export const maximoPara = (regiones: number) => (regiones > 100 ? 16 : 8);

export const cajaDe = (viewBox: string): Caja => {
  const [x, y, w, h] = viewBox.split(" ").map(Number);
  return { x, y, w, h };
};

const entre = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(v, hi));

/** The nearest zoom that keeps the drawing over its box: it can be neither
 * smaller than the box nor dragged out of it. All the way out it is therefore
 * always back in its place. */
export function limitar({ k, x, y }: Zoom, caja: Caja): Zoom {
  if (k <= 1) return SIN_ZOOM;
  return {
    k,
    x: entre(x, (caja.x + caja.w) * (1 - k), caja.x * (1 - k)),
    y: entre(y, (caja.y + caja.h) * (1 - k), caja.y * (1 - k)),
  };
}

/** `factor` times closer, with whatever is under `p` staying under it. */
export const acercar = (
  z: Zoom,
  factor: number,
  p: Punto,
  caja: Caja,
  maximo: number,
): Zoom => limitar(acercarEn(z, entre(z.k * factor, 1, maximo), p), caja);

export const mover = (z: Zoom, dx: number, dy: number, caja: Caja): Zoom =>
  limitar({ k: z.k, x: z.x + dx, y: z.y + dy }, caja);
