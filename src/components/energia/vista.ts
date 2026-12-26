import type { Locale } from "@/i18n/config";

// The arithmetic of the atlas map's camera. Pure, so it can be tested without a
// browser: `useVista` is the half that listens to fingers and wheels.
//
// A view is a screen transform: a map point `p` (in the geometry's own units)
// lands on `p * k + (x, y)` CSS pixels of the pane. No viewBox, no nested
// scale: one multiplication between a pixel and a place, in both directions.

export type Vista = { k: number; x: number; y: number };
export type Tamano = { w: number; h: number };
export type Punto = { x: number; y: number };

/** How far past the whole-country view a reader can go. At 40× a pixel is a
 * few hundred metres, enough to separate two plants that share a site. */
export const ZOOM_MAX = 40;

/** Room left around the country when all of it is in view. */
const MARGEN = 0.965;

/** The whole map, centred in the pane. */
export function encajar(pane: Tamano, mapa: Tamano): Vista {
  const k = Math.min(pane.w / mapa.w, pane.h / mapa.h) * MARGEN;
  return { k, x: (pane.w - mapa.w * k) / 2, y: (pane.h - mapa.h * k) / 2 };
}

/** Zoom keeping whatever is under `en` under `en`. */
export function acercarEn(vista: Vista, k: number, en: Punto): Vista {
  const f = k / vista.k;
  return { k, x: en.x - (en.x - vista.x) * f, y: en.y - (en.y - vista.y) * f };
}

const entre = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

/** The nearest legal view: zoom within limits and the map still in the pane.
 *
 * Zoomed in, the rule is that the middle of the pane stays over the map's
 * frame. At rest the map is centred. In between the first tightens into the
 * second, because a hard switch would make the map jump sideways in the first
 * notch of the wheel, away from the place under the cursor. */
export function limitar(vista: Vista, pane: Tamano, mapa: Tamano): Vista {
  const base = encajar(pane, mapa);
  const k = entre(vista.k, base.k, base.k * ZOOM_MAX);
  const v =
    k === vista.k
      ? vista
      : acercarEn(vista, k, { x: pane.w / 2, y: pane.h / 2 });
  const suelto = entre((k / base.k - 1) / 0.6, 0, 1);
  const eje = (pos: number, lado: number, largo: number) => {
    const centro = (lado - largo) / 2;
    const min = centro + (lado / 2 - largo - centro) * suelto;
    const max = centro + (lado / 2 - centro) * suelto;
    return entre(pos, min, max);
  };
  return {
    k,
    x: eje(v.x, pane.w, mapa.w * k),
    y: eje(v.y, pane.h, mapa.h * k),
  };
}

/** One step of the way from `a` to `b`. Scale moves geometrically, so a zoom
 * feels even; position follows *scale*, not time, which keeps the point under
 * the cursor still for the whole animation and not only at both ends of it. */
export function interpolar(a: Vista, b: Vista, t: number): Vista {
  if (t >= 1) return b;
  const k = a.k * Math.pow(b.k / a.k, t);
  const u = Math.abs(b.k - a.k) < a.k * 1e-4 ? t : (k - a.k) / (b.k - a.k);
  return { k, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

/** The view that frames a box given in map units. */
export function encuadrar(
  caja: readonly [number, number, number, number],
  pane: Tamano,
  mapa: Tamano,
  aire = 0.72,
): Vista {
  const [x0, y0, x1, y1] = caja;
  const k = Math.min(pane.w / (x1 - x0), pane.h / (y1 - y0)) * aire;
  return limitar(
    {
      k,
      x: pane.w / 2 - ((x0 + x1) / 2) * k,
      y: pane.h / 2 - ((y0 + y1) / 2) * k,
    },
    pane,
    mapa,
  );
}

/** How much one wheel event zooms. `deltaMode` is lines in Firefox with a
 * mouse and pixels everywhere else; a trackpad pinch arrives as a wheel event
 * with `ctrlKey` and deltas an order of magnitude smaller. */
export function factorRueda(evento: {
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
}): number {
  const px =
    evento.deltaY *
    (evento.deltaMode === 1 ? 33 : evento.deltaMode === 2 ? 400 : 1);
  // One flick of a free-spinning wheel can report thousands of pixels at once.
  const paso = entre(px, -240, 240);
  return Math.exp(-paso * (evento.ctrlKey ? 0.011 : 0.0024));
}

/** One name for the plants that share a dot: «Atucha I y II», with what the
 * names have in common said once. Names with nothing in common are listed. */
export function nombreSitio(
  nombres: readonly string[],
  locale: Locale,
): string {
  if (nombres.length < 2) return nombres[0] ?? "";
  const palabras = [...nombres]
    .sort((a, b) => a.localeCompare(b, locale))
    .map((nombre) => nombre.split(" "));
  let comunes = 0;
  while (
    palabras.every(
      (p) => p.length > comunes + 1 && p[comunes] === palabras[0][comunes],
    )
  ) {
    comunes++;
  }
  const partes = palabras.map((p, i) =>
    (i === 0 ? p : p.slice(comunes)).join(" "),
  );
  // Not Intl.ListFormat: it hears «II» as an i and writes «Atucha I e II», when
  // the numeral is read «dos».
  return `${partes.slice(0, -1).join(", ")} ${locale === "en" ? "and" : "y"} ${partes[partes.length - 1]}`;
}
