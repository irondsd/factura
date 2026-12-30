"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acercar,
  cajaDe,
  factorRueda,
  mover,
  type Punto,
  SIN_ZOOM,
  type Zoom,
} from "./zoom";

// Wheel, drag and pinch over a map's SVG.
//
// ── Why the wheel does not simply zoom ────────────────────────────────────
// The map is most of a screen tall and sits in an article. If every wheel over
// it zoomed, whoever scrolls down the page would stop at it, pulling the
// country apart instead of reading on. So a plain wheel is the map's only once
// the reader has moved the mouse on it since the page last scrolled: a map
// that slid in under a still cursor has not been pointed at. And with the whole
// map in view, scrolling down has nothing to undo and stays the page's.
// A trackpad pinch, or Ctrl with the wheel, says what it wants and always zooms.
//
// ── Why touch has listeners of its own ────────────────────────────────────
// One finger on the whole map has to go on scrolling the page. Two fingers, or
// one on a map already zoomed, belong to the map. That is decided event by
// event, by refusing the browser its default, and React's touch and wheel
// props are passive listeners that cannot refuse anything.

/** A wheel's momentum outlasts the zoom: what is left when the whole map is
 * back must not throw the page down. */
const INERCIA_MS = 250;
/** Below this a press is a click with an unsteady hand. */
const UMBRAL_PX = 4;

export function useMapaZoom({
  viewBox,
  maximo,
  alMover,
}: {
  viewBox: string;
  maximo: number;
  /** The drawing is moving under the pointer: whatever was pointed at is not
   * any more. */
  alMover: () => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const caja = useMemo(() => cajaDe(viewBox), [viewBox]);
  const [estado, setEstado] = useState({ viewBox, zoom: SIN_ZOOM });
  /** The same, readable by a listener between two renders. */
  const ultimo = useRef(estado);
  /** Set while a gesture is moving the map, so hovering keeps quiet. */
  const moviendo = useRef(false);

  // Another province is another drawing: a zoom kept from the last one means
  // nothing in it. A switch of measure keeps the box, and so the zoom.
  const zoom = estado.viewBox === viewBox ? estado.zoom : SIN_ZOOM;

  const cambiar = useCallback(
    (f: (z: Zoom) => Zoom) => {
      const antes =
        ultimo.current.viewBox === viewBox ? ultimo.current.zoom : SIN_ZOOM;
      ultimo.current = { viewBox, zoom: f(antes) };
      setEstado(ultimo.current);
    },
    [viewBox],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const actual = () =>
      ultimo.current.viewBox === viewBox ? ultimo.current.zoom : SIN_ZOOM;
    const enDibujo = (cx: number, cy: number): Punto => {
      const m = svg.getScreenCTM();
      if (!m) return { x: caja.x + caja.w / 2, y: caja.y + caja.h / 2 };
      return { x: (cx - m.e) / m.a, y: (cy - m.f) / m.d };
    };
    const escala = () => svg.getScreenCTM()?.a || 1;

    let apuntado = false;
    let previo: Punto | null = null;
    let ultimaRueda = -Infinity;

    const onScroll = () => {
      apuntado = false;
    };

    const onWheel = (e: WheelEvent) => {
      const pedido = e.ctrlKey || e.metaKey;
      const seguido = e.timeStamp - ultimaRueda < INERCIA_MS;
      if (!pedido) {
        if (!apuntado && !seguido) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if (e.deltaY > 0 && actual().k === 1 && !seguido) return;
      }
      e.preventDefault();
      ultimaRueda = e.timeStamp;
      const factor = factorRueda(e);
      const p = enDibujo(e.clientX, e.clientY);
      cambiar((z) => acercar(z, factor, p, caja, maximo));
    };

    // ── Mouse ──
    let agarre: { id: number; x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      apuntado = true;
      if (actual().k > 1)
        agarre = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // The browser also sends a move when the page scrolls under a mouse that
      // is not moving. Told apart by the screen's coordinates and not the
      // window's: embedded in someone else's page, it is the window that moves.
      if (previo && (previo.x !== e.screenX || previo.y !== e.screenY)) {
        apuntado = true;
      }
      previo = { x: e.screenX, y: e.screenY };
      if (!agarre || agarre.id !== e.pointerId) return;
      const dx = e.clientX - agarre.x;
      const dy = e.clientY - agarre.y;
      if (!moviendo.current) {
        if (Math.hypot(dx, dy) < UMBRAL_PX) return;
        moviendo.current = true;
        svg.setPointerCapture(e.pointerId);
      }
      alMover();
      agarre = { id: agarre.id, x: e.clientX, y: e.clientY };
      const s = escala();
      cambiar((z) => mover(z, dx / s, dy / s, caja));
    };
    const onPointerLeave = () => {
      apuntado = false;
      previo = null;
    };
    const soltar = () => {
      agarre = null;
      moviendo.current = false;
    };

    // ── Touch ──
    let dedos: { x: number; y: number; separacion: number; n: number } | null =
      null;

    // Not `targetTouches`: each finger's target is the region it came down on,
    // so two fingers on two departments would never meet in one list.
    const enMapa = (e: TouchEvent) =>
      [...e.touches].filter((t) => svg.contains(t.target as Node));
    const leer = ([a, b]: Touch[]) => {
      if (!b) return { x: a.clientX, y: a.clientY, separacion: 0, n: 1 };
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        separacion: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        n: 2,
      };
    };
    // Fingers come and go within one gesture, and each time it starts over
    // from where they now are.
    const onTouch = (e: TouchEvent) => {
      const toques = enMapa(e);
      dedos = toques.length > 0 ? leer(toques) : null;
      if (!dedos) moviendo.current = false;
    };
    const onTouchMove = (e: TouchEvent) => {
      // Not cancelable: the page is already scrolling, and this gesture is its.
      const toques = enMapa(e);
      if (!dedos || !e.cancelable || toques.length === 0) return;
      if (toques.length === 1 && actual().k === 1) return;
      e.preventDefault();
      const ahora = leer(toques);
      const antes = dedos;
      const dx = ahora.x - antes.x;
      const dy = ahora.y - antes.y;
      if (
        !moviendo.current &&
        ahora.n === 1 &&
        Math.hypot(dx, dy) < UMBRAL_PX
      ) {
        return;
      }
      moviendo.current = true;
      dedos = ahora;
      alMover();
      const s = escala();
      const p = enDibujo(ahora.x, ahora.y);
      const factor =
        ahora.n === 2 && antes.n === 2 && antes.separacion > 0
          ? ahora.separacion / antes.separacion
          : 1;
      cambiar((z) =>
        acercar(mover(z, dx / s, dy / s, caja), factor, p, caja, maximo),
      );
    };

    const activa = { passive: false } as const;
    window.addEventListener("scroll", onScroll, { passive: true });
    svg.addEventListener("wheel", onWheel, activa);
    svg.addEventListener("pointerdown", onPointerDown);
    svg.addEventListener("pointermove", onPointerMove);
    svg.addEventListener("pointerleave", onPointerLeave);
    svg.addEventListener("pointerup", soltar);
    svg.addEventListener("pointercancel", soltar);
    svg.addEventListener("touchstart", onTouch, { passive: true });
    svg.addEventListener("touchend", onTouch, { passive: true });
    svg.addEventListener("touchcancel", onTouch, { passive: true });
    svg.addEventListener("touchmove", onTouchMove, activa);
    return () => {
      window.removeEventListener("scroll", onScroll);
      svg.removeEventListener("wheel", onWheel);
      svg.removeEventListener("pointerdown", onPointerDown);
      svg.removeEventListener("pointermove", onPointerMove);
      svg.removeEventListener("pointerleave", onPointerLeave);
      svg.removeEventListener("pointerup", soltar);
      svg.removeEventListener("pointercancel", soltar);
      svg.removeEventListener("touchstart", onTouch);
      svg.removeEventListener("touchend", onTouch);
      svg.removeEventListener("touchcancel", onTouch);
      svg.removeEventListener("touchmove", onTouchMove);
      moviendo.current = false;
    };
  }, [alMover, caja, cambiar, maximo, viewBox]);

  /** For the buttons: about the middle of what is in view. */
  const porBoton = useCallback(
    (factor: number) =>
      cambiar((z) =>
        acercar(
          z,
          factor,
          { x: caja.x + caja.w / 2, y: caja.y + caja.h / 2 },
          caja,
          maximo,
        ),
      ),
    [caja, cambiar, maximo],
  );
  const reiniciar = useCallback(() => cambiar(() => SIN_ZOOM), [cambiar]);

  /** Asked by the hover handlers, so that they do not depend on the zoom. */
  const enMovimiento = useCallback(() => moviendo.current, []);

  return { svgRef, zoom, enMovimiento, porBoton, reiniciar };
}
