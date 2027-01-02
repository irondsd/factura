"use client";

import { ArrowDown, Maximize, Minus, Pause, Play, Plus } from "lucide-react";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SegmentedControl, Select } from "@/components/ui";
import {
  CAPAS,
  type Capa,
  CORTES_BALANCE,
  CORTES_FUENTE_GWH,
  CORTES_GWH,
  MESES,
  ULTIMO_INDICE,
  claseDe,
  valorProvincia,
} from "@/content/energia/atlas";
import type { Central } from "@/content/energia/centrales";
import geo from "@/content/energia/data/argentina-geo.json";
import {
  FUENTES,
  type Fuente,
  fuenteColor,
  TERMICAS,
  type Termica,
} from "@/content/energia/fuentes";
import {
  PROVINCIA_IDS,
  PROVINCIAS,
  type ProvinciaId,
  nombreProvincia,
} from "@/content/energia/provincias";
import type { Dictionary, Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import {
  trackCapa,
  trackCentral,
  trackFuente,
  trackPlay,
  trackProvincia,
  trackTamano,
  trackTecnologia,
} from "./analytics";
import { FichaCentral } from "./FichaCentral";
import { mesCorto, mesLargo, mw, numero, pct } from "./formato";
import { Perfil } from "./Perfil";
import { avisarProvincia } from "./provinciaElegida";
import { type Puntero, useVista } from "./useVista";
import { type Punto, type Tamano, type Vista, nombreSitio } from "./vista";

// The atlas map: provinces shaded by month, power plants on top, a profile of
// whatever is selected beside it (under it on a phone).
//
// Two layers. The provinces are SVG, because there are twenty-three of them and
// they are things a reader points at. The plants and every label are a canvas
// over it, because there are five hundred plants, their size is in screen
// pixels rather than in map units, and redrawing them in full is cheaper than
// asking the browser to restyle five hundred elements on each frame of a zoom.
//
// Nothing here is the only copy of a number: the page prints the same figures
// as tables, which is what a search engine, a screen reader and a reader
// without JavaScript get.

const MAPA: Tamano = { w: geo.width, h: geo.height };
const CAJAS = geo.boxes as unknown as Record<
  ProvinciaId,
  readonly [number, number, number, number]
>;
const FORMAS = geo.provincias as Record<ProvinciaId, string>;
const ROTULOS = geo.labels as unknown as Record<
  ProvinciaId,
  readonly [number, number]
>;

export type FuenteMapa = Fuente | "todas" | "ninguna";
export type CopiaAtlas = Pick<Dictionary["atlas"], "fuentes" | "map">;
/** The sources whose page shades the provinces by that source alone. A new one
 * needs its name in the dictionary and nothing else. */
export type FuenteConCapa = keyof CopiaAtlas["map"]["sourceLayers"];

/** The hydro page's second filter: dams CAMMESA counts as large, or the rest. */
const TAMANOS = ["todas", "grandes", "chicas"] as const;
type TamanoHidro = (typeof TAMANOS)[number];

/** The thermal page's: the plants that have one kind of machine. */
const TECNOLOGIAS = ["todas", ...TERMICAS] as const;
type FiltroTecnologia = Termica | "todas";

type Marca = Central & { px: number; py: number };

const enMapa = ([lon, lat]: [number, number]) => ({
  px: (lon - geo.projection.minLon) * geo.projection.kx,
  py: (geo.projection.maxLat - lat) * geo.projection.ky,
});

/** Area follows capacity, plus a floor so a 1 MW plant can still be found. */
const radioBase = (potencia: number | null) =>
  potencia === null ? 2.4 : 2.1 + Math.sqrt(potencia) * 0.165;

/** Dots grow with the zoom, far more slowly than the map does, and start
 * smaller where the whole country is drawn smaller. */
const crecer = (zoom: number, ancho: number) =>
  Math.pow(zoom, 0.24) * (ancho < 480 ? 0.86 : 1);

/** With this few plants on the map there is room for every name from the start,
 * and the reader came for those plants. */
const POCAS = 12;

const mostrar = (el: HTMLElement | null, block: ScrollLogicalPosition) =>
  el?.scrollIntoView({
    block,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });

const CORTES: Record<Capa, readonly number[]> = {
  demanda: CORTES_GWH,
  generacion: CORTES_GWH,
  balance: CORTES_BALANCE,
  fuente: CORTES_FUENTE_GWH,
};
const rampaDe = (capa: Capa) => (capa === "balance" ? "div" : "seq");

const color = (capa: Capa, valor: number | null): string =>
  valor === null
    ? "var(--choro-none)"
    : `var(--energia-${rampaDe(capa)}-${claseDe(valor, CORTES[capa]) + 1})`;

const Provincias = memo(function Provincias({
  capa,
  mes,
  fuente,
}: {
  capa: Capa;
  mes: number;
  fuente?: Fuente;
}) {
  return PROVINCIA_IDS.map((id) => (
    <path
      key={id}
      data-provincia={id}
      d={FORMAS[id]}
      className="transition-[fill] duration-300 motion-reduce:transition-none"
      style={{ fill: color(capa, valorProvincia(id, capa, mes, fuente)) }}
      stroke="var(--card)"
      strokeWidth={0.9}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
  ));
});

type Encima =
  | { tipo: "provincia"; id: ProvinciaId }
  | { tipo: "central"; id: string }
  | null;

export function MapaAtlas({
  centrales,
  copy,
  locale,
  fuente: fuenteInicial = "todas",
  capaFuente,
}: {
  centrales: readonly Central[];
  copy: CopiaAtlas;
  locale: Locale;
  fuente?: FuenteMapa;
  /** Offers, and opens on, the provinces shaded by this source alone. On that
   * page a province is also a filter: it dims the plants of every other one,
   * and the page's own figures hear about it. */
  capaFuente?: FuenteConCapa;
}) {
  const t = copy.map;
  const [capa, setCapa] = useState<Capa>(capaFuente ? "fuente" : "demanda");
  const [fuente, setFuente] = useState<FuenteMapa>(fuenteInicial);
  const [tamano, setTamano] = useState<TamanoHidro>("todas");
  const [tecnologia, setTecnologia] = useState<FiltroTecnologia>("todas");
  const [mes, setMes] = useState(ULTIMO_INDICE);
  const [andando, setAndando] = useState(false);
  const [provincia, setProvincia] = useState<ProvinciaId | null>(null);
  const [central, setCentral] = useState<string | null>(null);
  const [encima, setEncima] = useState<Encima>(null);
  const [zoom, setZoom] = useState(1);
  const [montado, setMontado] = useState(false);

  const pane = useRef<HTMLDivElement>(null);
  const perfil = useRef<HTMLDivElement>(null);
  const grupo = useRef<SVGGElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const actual = useRef<{ vista: Vista; tam: Tamano } | null>(null);
  const tintas = useRef<Record<string, string> | null>(null);

  const marcas = useMemo<Marca[]>(
    () =>
      centrales
        .map((c) => ({ ...c, ...enMapa(c.en) }))
        // Largest first, so a small plant is drawn over a big neighbour and
        // both can be seen and pressed.
        .sort((a, b) => (b.mw ?? 0) - (a.mw ?? 0)),
    [centrales],
  );
  const porId = useMemo(
    () => new Map(marcas.map((marca) => [marca.id, marca])),
    [marcas],
  );
  // Offered while the dots are the plants of their own page, and off otherwise:
  // a hidden filter must not go on filtering.
  const porTamano = capaFuente === "hidro" && fuente === "hidro";
  const porTecnologia = capaFuente === "termica" && fuente === "termica";
  const visibles = useMemo(
    () =>
      fuente === "ninguna"
        ? []
        : fuente === "todas"
          ? marcas
          : marcas.filter(
              (m) =>
                m.fuente === fuente &&
                (!porTamano ||
                  tamano === "todas" ||
                  m.hidro?.grande === (tamano === "grandes")) &&
                (!porTecnologia ||
                  tecnologia === "todas" ||
                  m.termica?.tecnologias.includes(tecnologia)),
            ),
    [marcas, fuente, porTamano, tamano, porTecnologia, tecnologia],
  );

  const pocas = visibles.length <= POCAS;
  const filtra = capaFuente !== undefined;
  const nombreCapa = (c: Capa) =>
    c === "fuente"
      ? capaFuente
        ? t.sourceLayers[capaFuente]
        : t.layers.generacion
      : t.layers[c];
  const valor = (id: ProvinciaId) => valorProvincia(id, capa, mes, capaFuente);

  // ── Painting ────────────────────────────────────────────────────────────
  const escena = useRef({
    visibles,
    pocas,
    provincia,
    central,
    encima,
    locale,
    filtra,
  });
  const pintar = useCallback((vista: Vista, tam: Tamano) => {
    actual.current = { vista, tam };
    grupo.current?.setAttribute(
      "transform",
      `matrix(${vista.k} 0 0 ${vista.k} ${vista.x} ${vista.y})`,
    );
    const canvas = lienzo.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    if (!tintas.current) {
      const css = getComputedStyle(canvas);
      const leer = (nombre: string) => css.getPropertyValue(nombre).trim();
      tintas.current = {
        ...Object.fromEntries(FUENTES.map((f) => [f, leer(`--energia-${f}`)])),
        card: leer("--card"),
        ink: leer("--ink"),
        letra: css.fontFamily,
      };
    }
    const tinta = tintas.current;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const ancho = Math.round(tam.w * dpr);
    const alto = Math.round(tam.h * dpr);
    if (canvas.width !== ancho || canvas.height !== alto) {
      canvas.width = ancho;
      canvas.height = alto;
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, tam.w, tam.h);

    const { visibles, pocas, provincia, central, encima, locale, filtra } =
      escena.current;
    const apagada = (m: Marca) =>
      filtra && provincia !== null && m.provincia !== provincia;
    const base = Math.min(tam.w / MAPA.w, tam.h / MAPA.h) * 0.965;
    const z = vista.k / base;
    const factor = crecer(z, tam.w);

    // Province names, where they fit inside the province.
    const rotulo = (
      texto: string,
      x: number,
      y: number,
      peso: number,
      alfa = 1,
    ) => {
      c.globalAlpha = alfa;
      c.lineWidth = 3;
      c.lineJoin = "round";
      c.strokeStyle = tinta.card;
      c.fillStyle = tinta.ink;
      c.font = `${peso} ${peso > 500 ? 11.5 : 11}px ${tinta.letra}`;
      c.strokeText(texto, x, y);
      c.fillText(texto, x, y);
      c.globalAlpha = 1;
    };

    // Dots.
    const enPane = visibles.flatMap((m) => {
      const x = m.px * vista.k + vista.x;
      const y = m.py * vista.k + vista.y;
      return x < -20 || y < -20 || x > tam.w + 20 || y > tam.h + 20
        ? []
        : [{ m, x, y, r: radioBase(m.mw) * factor }];
    });
    for (const { m, x, y, r } of enPane) {
      const alfa = apagada(m) ? 0.18 : 1;
      c.globalAlpha = alfa;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      if (m.mw === null) {
        c.fillStyle = tinta.card;
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = tinta[m.fuente];
        c.stroke();
      } else {
        c.globalAlpha = 0.88 * alfa;
        c.fillStyle = tinta[m.fuente];
        c.fill();
        c.globalAlpha = alfa;
        c.lineWidth = 1;
        c.strokeStyle = tinta.card;
        c.stroke();
      }
    }
    c.globalAlpha = 1;

    c.textBaseline = "middle";
    type Caja = [number, number, number, number];
    const ocupado: Caja[] = [];
    const libre = (caja: Caja) =>
      !ocupado.some(
        (o) =>
          caja[0] < o[2] && caja[2] > o[0] && caja[1] < o[3] && caja[3] > o[1],
      );

    // A handful of plants: all of them named at any zoom, before the provinces,
    // which give way. Plants on one site are one dot and get one name.
    if (pocas) {
      c.textAlign = "left";
      const sitios = new Set<string>();
      for (const { m, x, y, r } of enPane) {
        if (m.sitio && sitios.has(m.sitio)) continue;
        if (m.sitio) sitios.add(m.sitio);
        const texto = nombreSitio(
          m.sitio
            ? visibles.filter((v) => v.sitio === m.sitio).map((v) => v.nombre)
            : [m.nombre],
          locale,
        );
        c.font = `600 11.5px ${tinta.letra}`;
        const largo = c.measureText(texto).width;
        // To the right of the dot, or to its left at the edge of the pane.
        const inicio =
          x + r + 6 + largo > tam.w ? x - r - 4 - largo : x + r + 4;
        rotulo(texto, inicio, y, 600);
        ocupado.push([inicio - 3, y - 9, inicio + largo + 3, y + 9]);
      }
    }

    c.textAlign = "center";
    for (const id of PROVINCIA_IDS) {
      const caja = CAJAS[id];
      const texto = PROVINCIAS[id].corto;
      c.font = `500 11px ${tinta.letra}`;
      const largo = c.measureText(texto).width;
      const elegido = id === provincia;
      if (!elegido && largo + 8 > (caja[2] - caja[0]) * vista.k) continue;
      const x = ROTULOS[id][0] * vista.k + vista.x;
      const y = ROTULOS[id][1] * vista.k + vista.y;
      if (x < 0 || y < 0 || x > tam.w || y > tam.h) continue;
      const hueco: Caja = [x - largo / 2 - 3, y - 8, x + largo / 2 + 3, y + 8];
      if (pocas && !elegido && !libre(hueco)) continue;
      rotulo(texto, x, y, elegido ? 650 : 500);
      ocupado.push(hueco);
    }

    // Plant names once there is room for them, biggest first.
    if (z > 5 && !pocas) {
      c.textAlign = "left";
      let puestos = 0;
      for (const { m, x, y, r } of enPane) {
        if (puestos >= 36) break;
        if (apagada(m)) continue;
        c.font = `400 11px ${tinta.letra}`;
        const largo = c.measureText(m.nombre).width;
        const caja: Caja = [x + r + 3, y - 7, x + r + 6 + largo, y + 7];
        if (!libre(caja)) continue;
        rotulo(m.nombre, x + r + 4, y, 400, Math.min(1, (z - 5) / 1.5));
        ocupado.push(caja);
        puestos++;
      }
    }

    // The plant under the cursor and the one whose card is open.
    for (const id of [encima?.tipo === "central" ? encima.id : null, central]) {
      const m = id ? visibles.find((v) => v.id === id) : undefined;
      if (!m) continue;
      c.beginPath();
      c.arc(
        m.px * vista.k + vista.x,
        m.py * vista.k + vista.y,
        radioBase(m.mw) * factor + 3,
        0,
        Math.PI * 2,
      );
      c.lineWidth = 2;
      c.strokeStyle = tinta.ink;
      c.stroke();
    }
  }, []);

  // ── What is under a point ───────────────────────────────────────────────
  const buscar = useCallback((en: Punto, holgura: number): Encima => {
    const { vista, tam } = actual.current ?? {};
    const el = pane.current;
    if (!vista || !tam || !el) return null;
    const base = Math.min(tam.w / MAPA.w, tam.h / MAPA.h) * 0.965;
    const factor = crecer(vista.k / base, tam.w);
    let mejor: { id: string; d: number } | null = null;
    for (const m of escena.current.visibles) {
      const d =
        Math.hypot(
          m.px * vista.k + vista.x - en.x,
          m.py * vista.k + vista.y - en.y,
        ) -
        radioBase(m.mw) * factor;
      // `<=`: on a tie the later one wins, and the later one is drawn on top.
      if (d <= holgura && (!mejor || d <= Math.max(mejor.d, -1))) {
        mejor = { id: m.id, d };
      }
    }
    if (mejor) return { tipo: "central", id: mejor.id };
    const caja = el.getBoundingClientRect();
    const bajo = document.elementFromPoint(caja.left + en.x, caja.top + en.y);
    const id = bajo?.getAttribute("data-provincia") as ProvinciaId | null;
    return id ? { tipo: "provincia", id } : null;
  }, []);

  const elegirProvincia = useCallback(
    (id: ProvinciaId | null, via: "map" | "select") => {
      setProvincia(id);
      setCentral(null);
      if (id) trackProvincia(id, via);
    },
    [],
  );

  const vista = useVista(pane, {
    mapa: MAPA,
    onFrame: pintar,
    onZoom: setZoom,
    onHover: (en) => {
      const nuevo = en ? buscar(en, 3) : null;
      if (en && globo.current) {
        const ancho = actual.current?.tam.w ?? 0;
        const aLaIzquierda = en.x > ancho * 0.62;
        globo.current.style.transform = `translate(${en.x + (aLaIzquierda ? -14 : 14)}px, ${en.y + 14}px)${aLaIzquierda ? " translateX(-100%)" : ""}`;
      }
      setEncima((viejo) =>
        viejo?.tipo === nuevo?.tipo && viejo?.id === nuevo?.id ? viejo : nuevo,
      );
    },
    onTap: (en: Punto, puntero: Puntero) => {
      // A finger needs slack, but with the whole country in view there is a
      // plant within a fingertip of nearly everywhere, and a tap meant for a
      // province would never reach it.
      const dedo = 4 + Math.min(9, (zoom - 1) * 4.5);
      const hallado = buscar(en, puntero === "touch" ? dedo : 3);
      if (hallado?.tipo === "central") {
        const marca = porId.get(hallado.id);
        if (!marca) return;
        setCentral(marca.id);
        trackCentral(marca, "map");
      } else if (hallado) {
        elegirProvincia(hallado.id === provincia ? null : hallado.id, "map");
      } else {
        // Open sea: a way out of a selection that does not need a button.
        setCentral(null);
        setProvincia(null);
      }
    },
  });

  useLayoutEffect(() => {
    // The server drew the map with a viewBox, because it cannot know the size
    // of the pane; from here on the camera places it. Same picture, one frame.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMontado(true);
  }, []);

  useEffect(() => {
    escena.current = {
      visibles,
      pocas,
      provincia,
      central,
      encima,
      locale,
      filtra,
    };
    vista.repintar();
  }, [
    visibles,
    pocas,
    provincia,
    central,
    encima,
    locale,
    filtra,
    vista,
    montado,
  ]);

  useEffect(() => {
    if (filtra) avisarProvincia(provincia);
  }, [filtra, provincia]);

  // The labels are set in the page's own font, which may still be loading.
  useEffect(() => {
    document.fonts?.ready.then(() => vista.repintar());
  }, [vista]);

  // ── Time ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!andando) return;
    const reloj = window.setInterval(() => {
      setMes((m) => Math.min(m + 1, ULTIMO_INDICE));
    }, 620);
    return () => window.clearInterval(reloj);
  }, [andando]);
  if (andando && mes === ULTIMO_INDICE) setAndando(false);

  const reproducir = () => {
    if (andando) {
      setAndando(false);
      return;
    }
    if (mes === ULTIMO_INDICE) setMes(0);
    setAndando(true);
    trackPlay();
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const paso = 90;
    const acciones: Record<string, () => void> = {
      "+": () => vista.acercar(1.7),
      "=": () => vista.acercar(1.7),
      "-": () => vista.acercar(1 / 1.7),
      "0": () => vista.verTodo(),
      Escape: () => {
        setCentral(null);
        if (!central) setProvincia(null);
      },
      // With all of the country in view there is nowhere to go, and the arrows
      // are the page's scroll.
      ...(zoom > 1.02
        ? {
            ArrowLeft: () => vista.mover(paso, 0),
            ArrowRight: () => vista.mover(-paso, 0),
            ArrowUp: () => vista.mover(0, paso),
            ArrowDown: () => vista.mover(0, -paso),
          }
        : {}),
    };
    const accion = acciones[e.key];
    if (!accion) return;
    e.preventDefault();
    accion();
  };

  const abrirCentral = (id: string) => {
    const marca = porId.get(id);
    if (!marca) return;
    if (fuente !== "todas" && fuente !== marca.fuente) setFuente("todas");
    setCentral(id);
    trackCentral(marca, "list");
    const radio = 170;
    vista.irA([
      marca.px - radio,
      marca.py - radio,
      marca.px + radio,
      marca.py + radio,
    ]);
    // On a phone the list is under the map, which may be off the screen.
    const caja = pane.current?.getBoundingClientRect();
    if (caja && (caja.top < 0 || caja.bottom > window.innerHeight)) {
      mostrar(pane.current, "center");
    }
  };

  const texto = (v: number | null) =>
    v === null
      ? t.noData
      : capa === "balance"
        ? pct(v, locale)
        : `${numero(v, locale, v > 0 && v < 10 ? 1 : 0)}\u00a0GWh`;

  const marcaEncima =
    encima?.tipo === "central" ? porId.get(encima.id) : undefined;
  const fichaDe = central ? porId.get(central) : undefined;
  const vecinas = fichaDe?.sitio
    ? marcas
        .filter((m) => m.sitio === fichaDe.sitio)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, locale))
    : [];
  const cortes = CORTES[capa];
  const rampa = rampaDe(capa);
  const contornos = [
    encima?.tipo === "provincia" ? encima.id : null,
    provincia,
  ].filter((id): id is ProvinciaId => id !== null);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <Control nombre={t.layer}>
          <SegmentedControl
            size={32}
            dividers
            label={t.layer}
            options={(capaFuente ? (["fuente", ...CAPAS] as const) : CAPAS).map(
              (c) => ({ value: c, label: nombreCapa(c) }),
            )}
            value={capa}
            onChange={(c) => {
              if (c === capa) return;
              setCapa(c);
              trackCapa(c);
            }}
          />
        </Control>
        <Control nombre={t.province}>
          <Select
            aria-label={t.province}
            value={provincia ?? ""}
            onChange={(e) => {
              const id = (e.target.value || null) as ProvinciaId | null;
              elegirProvincia(id, "select");
              if (id) vista.irA(CAJAS[id]);
              else vista.verTodo();
            }}
            className="h-8 min-w-[190px] py-0 text-xs"
          >
            <option value="">{t.country}</option>
            {PROVINCIA_IDS.map((id) => (
              <option key={id} value={id}>
                {nombreProvincia(id, locale)}
              </option>
            ))}
          </Select>
        </Control>
        <Control nombre={t.plants} className="w-full lg:w-auto">
          {/* These chips are also the key to the dots, so each carries its
              colour whether or not it is the one selected. */}
          <div
            role="group"
            aria-label={t.plants}
            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 [scrollbar-width:none]"
          >
            {(["todas", ...FUENTES, "ninguna"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={fuente === f}
                onClick={() => {
                  if (f === fuente) return;
                  setFuente(f);
                  trackFuente(f);
                  if (fichaDe && f !== "todas" && fichaDe.fuente !== f) {
                    setCentral(null);
                  }
                }}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 font-prose text-xs whitespace-nowrap transition-colors",
                  fuente === f
                    ? "border-ink/40 bg-paper-tint font-medium text-ink"
                    : "border-line bg-card text-muted hover:border-accent",
                )}
              >
                {f !== "todas" && f !== "ninguna" && (
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full"
                    style={{ background: fuenteColor(f) }}
                  />
                )}
                {f === "todas"
                  ? t.allPlants
                  : f === "ninguna"
                    ? t.noPlants
                    : copy.fuentes[f]}
              </button>
            ))}
          </div>
        </Control>
        {porTamano && (
          <Control nombre={t.size.label}>
            <SegmentedControl<TamanoHidro>
              size={32}
              dividers
              label={t.size.label}
              options={TAMANOS.map((v) => ({ value: v, label: t.size[v] }))}
              value={tamano}
              onChange={(v) => {
                if (v === tamano) return;
                setTamano(v);
                trackTamano(v, "size_map");
                if (
                  fichaDe &&
                  v !== "todas" &&
                  fichaDe.hidro?.grande !== (v === "grandes")
                ) {
                  setCentral(null);
                }
              }}
            />
          </Control>
        )}
        {porTecnologia && (
          <Control nombre={t.technology.label}>
            <Select
              aria-label={t.technology.label}
              value={tecnologia}
              onChange={(e) => {
                const elegida = e.target.value as FiltroTecnologia;
                setTecnologia(elegida);
                trackTecnologia(elegida, "technology_map");
                if (
                  fichaDe &&
                  elegida !== "todas" &&
                  !fichaDe.termica?.tecnologias.includes(elegida)
                ) {
                  setCentral(null);
                }
              }}
              className="h-8 min-w-[190px] py-0 text-xs"
            >
              {TECNOLOGIAS.map((v) => (
                <option key={v} value={v}>
                  {t.technology[v]}
                </option>
              ))}
            </Select>
          </Control>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="@container relative h-[min(68svh,560px)] overflow-hidden rounded-md border border-line bg-paper sm:h-[min(82svh,720px)]">
            <div
              ref={pane}
              tabIndex={0}
              role="group"
              aria-label={t.label}
              onKeyDown={alTeclear}
              className="absolute inset-0 cursor-grab touch-pan-y select-none font-prose outline-offset-[-3px] data-[arrastrando]:cursor-grabbing [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]"
            >
              <svg
                aria-hidden
                width="100%"
                height="100%"
                viewBox={montado ? undefined : `0 0 ${MAPA.w} ${MAPA.h}`}
                className="block"
              >
                <g ref={grupo}>
                  <Provincias capa={capa} mes={mes} fuente={capaFuente} />
                  {contornos.map((id, i) => (
                    <path
                      key={`${i}-${id}`}
                      d={FORMAS[id]}
                      fill="none"
                      stroke="var(--ink)"
                      strokeWidth={id === provincia ? 2 : 1.2}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  ))}
                </g>
              </svg>
              <canvas
                ref={lienzo}
                aria-hidden
                className="pointer-events-none absolute inset-0 size-full"
              />
            </div>

            <div
              ref={globo}
              aria-hidden
              className={cn(
                "pointer-events-none absolute top-0 left-0 z-10 max-w-[230px] rounded-md border border-line bg-card px-2.5 py-1.5 font-prose text-xs whitespace-nowrap text-ink shadow-[0_2px_8px_rgba(0,0,0,0.1)]",
                !encima && "invisible",
              )}
            >
              {encima?.tipo === "provincia" && (
                <>
                  <span className="block font-medium">
                    {nombreProvincia(encima.id, locale)}
                  </span>
                  <span className="text-muted">
                    {nombreCapa(capa)}: {texto(valor(encima.id))}
                  </span>
                </>
              )}
              {marcaEncima && (
                <>
                  <span className="block truncate font-medium">
                    {marcaEncima.nombre}
                  </span>
                  <span className="flex items-center gap-1.5 text-muted">
                    <span
                      className="size-2 rounded-full"
                      style={{ background: fuenteColor(marcaEncima.fuente) }}
                    />
                    {copy.fuentes[marcaEncima.fuente]}
                    {marcaEncima.mw !== null &&
                      ` · ${mw(marcaEncima.mw, locale)}`}
                  </span>
                </>
              )}
            </div>

            {/* In a narrow pane, on a phone or in an article's column, the
                country reaches the corners, so the buttons and the hint go
                where there is only sea. */}
            <div className="absolute top-3 right-3 z-20 flex flex-col @max-[480px]:top-[42%] @max-[480px]:right-2 overflow-hidden rounded-md border border-line bg-card shadow-[0_1px_4px_rgba(0,0,0,0.08)]">
              <BotonMapa
                nombre={t.zoomIn}
                onClick={() => vista.acercar(1.9)}
                disabled={zoom > 39.5}
              >
                <Plus size={17} aria-hidden />
              </BotonMapa>
              <BotonMapa
                nombre={t.zoomOut}
                onClick={() => vista.acercar(1 / 1.9)}
                disabled={zoom < 1.01}
              >
                <Minus size={17} aria-hidden />
              </BotonMapa>
              <BotonMapa
                nombre={t.reset}
                onClick={() => vista.verTodo()}
                disabled={zoom < 1.01}
              >
                <Maximize size={15} aria-hidden />
              </BotonMapa>
            </div>

            {/* Says how to zoom until the reader has done it once. */}
            <p
              className={cn(
                "pointer-events-none absolute top-3 left-3 m-0 max-w-[150px] font-prose text-[11.5px] leading-snug text-muted transition-opacity duration-500 @max-[480px]:top-[69%] @max-[480px]:right-2 @max-[480px]:left-auto @max-[480px]:max-w-[118px] @max-[480px]:text-right",
                (zoom > 1.05 || fichaDe || provincia) && "opacity-0",
              )}
            >
              <span className="pointer-coarse:hidden">{t.hintMouse}</span>
              <span className="hidden pointer-coarse:inline">
                {t.hintTouch}
              </span>
            </p>

            {/* Below `lg` the profile sits under the map, out of sight of the
                finger that chose the province: say the number here and offer
                the way down. */}
            {provincia && !fichaDe && (
              <div className="absolute inset-x-2 bottom-2 z-20 flex items-center gap-3 rounded-md border border-line bg-card py-2 pr-2 pl-3.5 font-prose text-xs shadow-[0_4px_16px_rgba(0,0,0,0.12)] lg:hidden">
                <p className="m-0 min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {nombreProvincia(provincia, locale)}
                  </span>
                  <span className="text-muted">
                    {nombreCapa(capa)}: {texto(valor(provincia))}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => mostrar(perfil.current, "start")}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-line px-3 text-ink transition-colors hover:border-accent"
                >
                  {t.seeProfile}
                  <ArrowDown size={14} aria-hidden />
                </button>
              </div>
            )}

            {fichaDe && (
              <FichaCentral
                key={fichaDe.sitio ?? fichaDe.id}
                central={fichaDe}
                vecinas={vecinas}
                copy={copy}
                locale={locale}
                onCentral={(id) => {
                  setCentral(id);
                  trackCentral({ id, fuente: fichaDe.fuente }, "list");
                }}
                onClose={() => setCentral(null)}
              />
            )}
          </div>

          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={reproducir}
              aria-label={andando ? t.pause : t.play}
              title={andando ? t.pause : t.play}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink transition-colors hover:border-accent hover:text-accent-text"
            >
              {andando ? (
                <Pause size={16} aria-hidden />
              ) : (
                <Play size={16} aria-hidden className="translate-x-px" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <input
                type="range"
                min={0}
                max={ULTIMO_INDICE}
                value={mes}
                aria-label={t.month}
                aria-valuetext={mesLargo(MESES[mes], locale)}
                onChange={(e) => {
                  setAndando(false);
                  setMes(Number(e.target.value));
                }}
                className="block h-6 w-full cursor-pointer touch-pan-y accent-[var(--accent)]"
              />
              <div
                aria-hidden
                className="relative mx-2 h-3.5 font-mono text-[10.5px] text-muted"
              >
                {MESES.map(
                  (m, i) =>
                    m.endsWith("-01") && (
                      <span
                        key={m}
                        className="absolute -translate-x-1/2"
                        style={{ left: `${(i / ULTIMO_INDICE) * 100}%` }}
                      >
                        {m.slice(0, 4)}
                      </span>
                    ),
                )}
              </div>
            </div>
            <output className="w-[82px] shrink-0 text-right font-mono text-[13px] text-ink">
              {mesCorto(MESES[mes], locale)}
            </output>
          </div>

          <div className="mt-4">
            <p className="m-0 font-prose text-xs text-muted">
              {t.layerUnits[capa === "fuente" ? "generacion" : capa]}
            </p>
            <ol className="m-0 mt-1.5 flex list-none p-0">
              {Array.from({ length: cortes.length + 1 }, (_, i) => (
                <li key={i} className="min-w-0 flex-1">
                  <span
                    className="block h-2.5 border-r border-card"
                    style={{ background: `var(--energia-${rampa}-${i + 1})` }}
                  />
                  <span className="mt-1 block font-mono text-[10.5px] whitespace-nowrap text-muted">
                    {i === 0
                      ? `<${numero(cortes[0], locale)}`
                      : i === cortes.length
                        ? `≥${numero(cortes[i - 1], locale)}`
                        : numero(cortes[i - 1], locale)}
                  </span>
                </li>
              ))}
              <li className="ml-3 shrink-0">
                <span className="block h-2.5 bg-[var(--choro-none)]" />
                <span className="mt-1 block font-mono text-[10.5px] text-muted">
                  {t.noData}
                </span>
              </li>
            </ol>
            {fuente !== "ninguna" && (
              <p className="m-0 mt-2.5 font-prose text-xs leading-[1.6] text-muted">
                {t.sizeNote}
                {porTamano && ` ${t.size.note}`}
                {porTecnologia && ` ${t.technology.note}`}
              </p>
            )}
          </div>
        </div>

        <div ref={perfil} className="min-w-0 scroll-mt-20">
          <Perfil
            provincia={provincia}
            mes={mes}
            centrales={fuente === "ninguna" ? marcas : visibles}
            copy={copy}
            locale={locale}
            onCentral={abrirCentral}
            onVolver={() => {
              setProvincia(null);
              setCentral(null);
              vista.verTodo();
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Control({
  nombre,
  className,
  children,
}: {
  nombre: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <span aria-hidden className="mb-1.5 block font-prose text-xs text-muted">
        {nombre}
      </span>
      {children}
    </div>
  );
}

function BotonMapa({
  nombre,
  children,
  ...props
}: {
  nombre: string;
  onClick: () => void;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={nombre}
      title={nombre}
      {...props}
      className="inline-flex size-9 items-center justify-center border-b border-line text-ink transition-colors last:border-b-0 enabled:hover:bg-paper-tint disabled:text-muted-faint pointer-coarse:size-11"
    >
      {children}
    </button>
  );
}
