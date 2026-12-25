"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  acercarEn,
  encajar,
  encuadrar,
  factorRueda,
  interpolar,
  limitar,
  type Punto,
  type Tamano,
  type Vista,
} from "./vista";

// Wheel, mouse, fingers and keys → a view of the map.
//
// The view lives in a ref and is handed to `onFrame` inside an animation frame.
// React never sees it: a drag is sixty views a second, and re-rendering the
// profile, the legend and the slider for each is how a map gets to feel heavy.
//
// ── Living inside a page that scrolls ─────────────────────────────────────
// This map takes the wheel, which most of the time is the wrong thing to do to
// a reader who is only trying to get past it. Three rules keep it honest:
//   • a scroll that began outside the map goes on scrolling the page when the
//     map slides under the cursor;
//   • zooming out with the whole country already in view is not a zoom, so the
//     event is left to the page;
//   • on a touch screen one finger scrolls the page until the map has been
//     zoomed in. Two fingers always belong to the map.

/** Wheel events closer together than this are one gesture. */
const MISMO_GESTO_MS = 220;
const TOQUE_PX = 9;
const TOQUE_MS = 400;
const DOBLE_TOQUE_MS = 300;

export type Puntero = "mouse" | "touch";

type Opciones = {
  mapa: Tamano;
  /** Paint this view. Called inside an animation frame. */
  onFrame: (vista: Vista, pane: Tamano) => void;
  /** A click or a tap, not a drag. Pane coordinates. */
  onTap: (en: Punto, puntero: Puntero) => void;
  /** The mouse over the map at rest, or null when it leaves or starts to drag. */
  onHover: (en: Punto | null) => void;
  /** The zoom settled on, as a multiple of the whole-country view. */
  onZoom: (zoom: number) => void;
};

export type ControlVista = {
  acercar: (factor: number) => void;
  mover: (dx: number, dy: number) => void;
  verTodo: () => void;
  irA: (caja: readonly [number, number, number, number]) => void;
  /** Repaint without moving: a layer changed. */
  repintar: () => void;
};

export function useVista(
  pane: React.RefObject<HTMLElement | null>,
  opciones: Opciones,
): ControlVista {
  const opts = useRef(opciones);
  useEffect(() => {
    opts.current = opciones;
  });

  const motor = useRef<ControlVista | null>(null);

  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    const mapa = opts.current.mapa;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");

    let tam: Tamano = { w: el.clientWidth, h: el.clientHeight };
    let vista = encajar(tam, mapa);
    let destino = vista;
    /** Time constant of the chase towards `destino`, ms; 0 lands at once. */
    let tau = 0;
    let inercia: Punto | null = null;
    let cuadro = 0;
    let antes = 0;
    let zoomAvisado = 1;

    const base = () => encajar(tam, mapa).k;
    const zoom = () => vista.k / base();

    const avisar = () => {
      const z = zoom();
      // One finger pans only once there is somewhere to pan to; until then a
      // vertical swipe is the page's.
      el.style.touchAction = z > 1.02 ? "none" : "pan-y";
      if (Math.abs(z - zoomAvisado) > 0.01) {
        zoomAvisado = z;
        opts.current.onZoom(z);
      }
    };

    const paso = (ahora: number) => {
      const dt = Math.min(64, antes ? ahora - antes : 16);
      antes = ahora;
      cuadro = 0;
      let sigue = false;

      if (inercia) {
        const pedida = {
          ...vista,
          x: vista.x + inercia.x * dt,
          y: vista.y + inercia.y * dt,
        };
        vista = limitar(pedida, tam, mapa);
        destino = vista;
        const freno = Math.exp(-dt / 300);
        inercia = {
          x: vista.x === pedida.x ? inercia.x * freno : 0,
          y: vista.y === pedida.y ? inercia.y * freno : 0,
        };
        if (Math.hypot(inercia.x, inercia.y) < 0.015) inercia = null;
        else sigue = true;
      } else if (vista !== destino) {
        const t = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
        const cerca =
          Math.abs(Math.log(destino.k / vista.k)) < 0.0008 &&
          Math.hypot(destino.x - vista.x, destino.y - vista.y) < 0.35;
        vista = cerca ? destino : interpolar(vista, destino, t);
        sigue = vista !== destino;
      }

      opts.current.onFrame(vista, tam);
      if (sigue) pedir();
      else {
        antes = 0;
        avisar();
      }
    };
    const pedir = () => {
      if (!cuadro) cuadro = requestAnimationFrame(paso);
    };
    const ir = (a: Vista, suavidad: number) => {
      inercia = null;
      destino = limitar(a, tam, mapa);
      tau = quieto.matches ? 0 : suavidad;
      pedir();
    };

    // ── Wheel and trackpad ────────────────────────────────────────────────
    let ruedaPagina = 0;
    let ruedaMapa = 0;
    const lugar = (e: { clientX: number; clientY: number }): Punto => {
      const caja = el.getBoundingClientRect();
      return { x: e.clientX - caja.left, y: e.clientY - caja.top };
    };
    // On the window and capturing: it hears the wheel wherever it turns, which
    // is how a gesture is known to have started outside.
    const alRodarPagina = (e: WheelEvent) => {
      if (!el.contains(e.target as Node)) ruedaPagina = e.timeStamp;
    };
    const alRodar = (e: WheelEvent) => {
      const ahora = e.timeStamp;
      if (!e.ctrlKey && ahora - ruedaPagina < MISMO_GESTO_MS) {
        ruedaPagina = ahora;
        return;
      }
      const deLado =
        !e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.4;
      const enReposo = destino.k <= base() * 1.001;
      if (enReposo && (deLado || e.deltaY > 0)) {
        // Nothing left to zoom out of. Let the page have it, unless this is the
        // tail of the same flick that brought the map here.
        if (e.ctrlKey || ahora - ruedaMapa < MISMO_GESTO_MS) {
          ruedaMapa = e.ctrlKey ? ruedaMapa : ahora;
          e.preventDefault();
        } else ruedaPagina = ahora;
        return;
      }
      e.preventDefault();
      ruedaMapa = ahora;
      opts.current.onHover(null);
      if (deLado) {
        ir({ ...destino, x: destino.x - e.deltaX }, 40);
        return;
      }
      const limite = limitar(
        { ...destino, k: destino.k * factorRueda(e) },
        tam,
        mapa,
      );
      ir(acercarEn(destino, limite.k, lugar(e)), e.ctrlKey ? 35 : 85);
    };

    // ── Dragging, shared by the mouse and one finger ──────────────────────
    let huella: { t: number; x: number; y: number }[] = [];
    const seguir = (p: Punto, t: number) => {
      huella.push({ t, ...p });
      while (huella.length > 2 && t - huella[0].t > 90) huella.shift();
    };
    const soltar = (t: number) => {
      const a = huella[0];
      const b = huella[huella.length - 1];
      huella = [];
      // Held still before letting go: the hand stopped, so the map does too.
      if (!a || !b || b.t - a.t < 12 || t - b.t > 60 || quieto.matches) return;
      const v = { x: (b.x - a.x) / (b.t - a.t), y: (b.y - a.y) / (b.t - a.t) };
      if (Math.hypot(v.x, v.y) > 0.12) {
        inercia = v;
        pedir();
      }
    };
    const arrastrar = (dx: number, dy: number) => {
      inercia = null;
      vista = limitar(
        { ...vista, x: vista.x + dx, y: vista.y + dy },
        tam,
        mapa,
      );
      destino = vista;
      pedir();
    };

    // ── Mouse and pen ─────────────────────────────────────────────────────
    let raton: { id: number; desde: Punto; en: Punto; movido: boolean } | null =
      null;
    const alBajar = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      const p = lugar(e);
      inercia = null;
      raton = { id: e.pointerId, desde: p, en: p, movido: false };
      huella = [];
      seguir(p, e.timeStamp);
    };
    const alMover = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const p = lugar(e);
      if (!raton) {
        opts.current.onHover(p);
        return;
      }
      if (e.pointerId !== raton.id) return;
      if (!raton.movido) {
        if (Math.hypot(p.x - raton.desde.x, p.y - raton.desde.y) < 4) return;
        raton.movido = true;
        // Only now: capturing on press would steal the click from a button.
        el.setPointerCapture(e.pointerId);
        el.dataset.arrastrando = "";
        opts.current.onHover(null);
      }
      arrastrar(p.x - raton.en.x, p.y - raton.en.y);
      raton.en = p;
      seguir(p, e.timeStamp);
    };
    const alSubir = (e: PointerEvent) => {
      if (!raton || e.pointerId !== raton.id) return;
      const { movido, en } = raton;
      raton = null;
      delete el.dataset.arrastrando;
      if (movido) soltar(e.timeStamp);
      else if (e.type === "pointerup") opts.current.onTap(en, "mouse");
    };
    const alSalir = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && !raton) opts.current.onHover(null);
    };
    const alDobleClic = (e: MouseEvent) => {
      ir(
        acercarEn(destino, destino.k * (e.shiftKey ? 1 / 2.2 : 2.2), lugar(e)),
        110,
      );
    };

    // ── Fingers ───────────────────────────────────────────────────────────
    // Touch events rather than pointer events: only a non-passive `touchmove`
    // can refuse the page its scroll in the middle of a gesture, and that is
    // what a second finger landing late requires.
    let dedos: Punto[] = [];
    let toque: { en: Punto; t: number; valido: boolean } | null = null;
    let ultimoToque: { en: Punto; t: number } | null = null;
    const puntos = (e: TouchEvent) => Array.from(e.targetTouches).map(lugar);
    const alTocar = (e: TouchEvent) => {
      dedos = puntos(e);
      inercia = null;
      destino = vista;
      if (dedos.length === 1) {
        toque = { en: dedos[0], t: e.timeStamp, valido: true };
        huella = [];
        seguir(dedos[0], e.timeStamp);
      } else {
        if (toque) toque.valido = false;
        ultimoToque = null;
        if (e.cancelable) e.preventDefault();
      }
    };
    const alDeslizar = (e: TouchEvent) => {
      const ahora = puntos(e);
      if (ahora.length >= 2 && dedos.length >= 2) {
        if (e.cancelable) e.preventDefault();
        const medio = (p: Punto[]) => ({
          x: (p[0].x + p[1].x) / 2,
          y: (p[0].y + p[1].y) / 2,
        });
        const largo = (p: Punto[]) =>
          Math.max(12, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y));
        const a = medio(dedos);
        const b = medio(ahora);
        const corrida = {
          ...vista,
          x: vista.x + b.x - a.x,
          y: vista.y + b.y - a.y,
        };
        const k = limitar(
          { ...corrida, k: vista.k * (largo(ahora) / largo(dedos)) },
          tam,
          mapa,
        ).k;
        vista = limitar(acercarEn(corrida, k, b), tam, mapa);
        destino = vista;
        pedir();
      } else if (ahora.length === 1 && dedos.length >= 1) {
        const p = ahora[0];
        if (
          toque &&
          Math.hypot(p.x - toque.en.x, p.y - toque.en.y) > TOQUE_PX
        ) {
          toque.valido = false;
        }
        if (zoom() > 1.02) {
          if (e.cancelable) e.preventDefault();
          arrastrar(p.x - dedos[0].x, p.y - dedos[0].y);
          seguir(p, e.timeStamp);
        }
      }
      dedos = ahora;
    };
    const alLevantar = (e: TouchEvent) => {
      dedos = puntos(e);
      if (dedos.length > 0) {
        // Down from two fingers to one: carry on panning from where it is.
        huella = [];
        seguir(dedos[0], e.timeStamp);
        return;
      }
      const t = toque;
      toque = null;
      if (e.type === "touchcancel") return;
      if (!t?.valido || e.timeStamp - t.t > TOQUE_MS) {
        if (zoom() > 1.02) soltar(e.timeStamp);
        avisar();
        return;
      }
      // Ours from here on: no synthetic mouse events, no double-tap page zoom.
      if (e.cancelable) e.preventDefault();
      if (
        ultimoToque &&
        e.timeStamp - ultimoToque.t < DOBLE_TOQUE_MS &&
        Math.hypot(t.en.x - ultimoToque.en.x, t.en.y - ultimoToque.en.y) < 32
      ) {
        ultimoToque = null;
        ir(acercarEn(destino, destino.k * 2.4, t.en), 110);
        return;
      }
      ultimoToque = { en: t.en, t: e.timeStamp };
      opts.current.onTap(t.en, "touch");
    };

    // ── Size ──────────────────────────────────────────────────────────────
    const talla = new ResizeObserver(() => {
      const nueva = { w: el.clientWidth, h: el.clientHeight };
      if (!nueva.w || !nueva.h) return;
      if (nueva.w === tam.w && nueva.h === tam.h) return;
      // Same zoom, same place in the middle, in the new frame.
      const z = zoom();
      const centro = {
        x: (tam.w / 2 - vista.x) / vista.k,
        y: (tam.h / 2 - vista.y) / vista.k,
      };
      tam = nueva;
      const k = base() * z;
      vista = limitar(
        { k, x: tam.w / 2 - centro.x * k, y: tam.h / 2 - centro.y * k },
        tam,
        mapa,
      );
      destino = vista;
      pedir();
    });
    talla.observe(el);

    const activo = { passive: false } as const;
    window.addEventListener("wheel", alRodarPagina, {
      passive: true,
      capture: true,
    });
    el.addEventListener("wheel", alRodar, activo);
    el.addEventListener("pointerdown", alBajar);
    el.addEventListener("pointermove", alMover);
    el.addEventListener("pointerup", alSubir);
    el.addEventListener("pointercancel", alSubir);
    el.addEventListener("pointerleave", alSalir);
    el.addEventListener("dblclick", alDobleClic);
    el.addEventListener("touchstart", alTocar, activo);
    el.addEventListener("touchmove", alDeslizar, activo);
    el.addEventListener("touchend", alLevantar, activo);
    el.addEventListener("touchcancel", alLevantar, activo);

    motor.current = {
      acercar: (factor) =>
        ir(
          acercarEn(
            destino,
            limitar({ ...destino, k: destino.k * factor }, tam, mapa).k,
            { x: tam.w / 2, y: tam.h / 2 },
          ),
          110,
        ),
      mover: (dx, dy) =>
        ir({ ...destino, x: destino.x + dx, y: destino.y + dy }, 70),
      verTodo: () => ir(encajar(tam, mapa), 130),
      irA: (caja) => ir(encuadrar(caja, tam, mapa), 150),
      repintar: pedir,
    };
    pedir();

    return () => {
      cancelAnimationFrame(cuadro);
      talla.disconnect();
      window.removeEventListener("wheel", alRodarPagina, { capture: true });
      el.removeEventListener("wheel", alRodar);
      el.removeEventListener("pointerdown", alBajar);
      el.removeEventListener("pointermove", alMover);
      el.removeEventListener("pointerup", alSubir);
      el.removeEventListener("pointercancel", alSubir);
      el.removeEventListener("pointerleave", alSalir);
      el.removeEventListener("dblclick", alDobleClic);
      el.removeEventListener("touchstart", alTocar);
      el.removeEventListener("touchmove", alDeslizar);
      el.removeEventListener("touchend", alLevantar);
      el.removeEventListener("touchcancel", alLevantar);
      motor.current = null;
    };
  }, [pane]);

  const llamar = useCallback(
    <K extends keyof ControlVista>(que: K) =>
      ((...args: Parameters<ControlVista[K]>) =>
        (
          motor.current?.[que] as
            | ((...a: Parameters<ControlVista[K]>) => void)
            | undefined
        )?.(...args)) as ControlVista[K],
    [],
  );
  return useMemo(
    () => ({
      acercar: llamar("acercar"),
      mover: llamar("mover"),
      verTodo: llamar("verTodo"),
      irA: llamar("irA"),
      repintar: llamar("repintar"),
    }),
    [llamar],
  );
}
