"use client";

import { Maximize, Minus, Plus } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SegmentedControl } from "@/components/ui";
import { DataTable, type DataColumn } from "@/components/figures/DataTable";
import { cn } from "@/lib/cn";
import { useMapaZoom } from "./useMapaZoom";
import { maximoPara } from "./zoom";

// A shaded choropleth: an SVG map, a legend, a hovering tooltip and the table
// that carries the same numbers as text. It knows about none of the geographies
// it draws and nothing about what is being measured — the geometry and the
// wording both arrive as props.
//
// Wrappers bind it to a territory: `MapaCaba` for the 48 barrios and 15
// comunas, `MapaPba` for the 26 partidos of the Gran Buenos Aires and the 135
// of the province. Pages use those, never this.
//
// ── What it does and does not know ────────────────────────────────────────
// It takes regions with a `value` (a number, to shade and sort by) and a
// `display` (the string to print). It never learns whether that is dollars per
// metre or pesos a month: the server component formats, this one draws. If a
// prop ever has to say which metric is on screen, the seam has moved.
//
// ── Why the geometry comes through props here but not from a page ──────────
// The path data is imported by the wrapper, which is itself a client module,
// so it lands in a JS chunk cached across the section. Passing it from a
// *server* component would be the mistake the wrappers exist to prevent: it
// would put 40 KB of paths in the page's HTML *and* again in the RSC payload.
//
// ── Why the table is not optional ─────────────────────────────────────────
// The map is the second representation, not the first. A choropleth carries no
// text, so on its own the page would ship a picture of its data and no data:
// nothing for a crawler (see AUTHORING.md §7), nothing for a screen reader,
// and dozens of polygons that on a phone are smaller than a fingertip. The
// table is the answer to all three, and it is why the map can stay simple.
//
// ── Why the switches live on this side of the seam ────────────────────────
// Everything the switches change — the shading, the stat line, the coverage
// note, the table — changes together. A stat line still quoting 2 ambientes
// under a map showing 3 is worse than no stat line at all. A client component
// is server-rendered too, so the initial HTML carries the heading, the figures
// and the table; only the interaction waits for the browser.

export type MapRegion = {
  /** Must match a key in the geometry for this view's `geo`. */
  id: string;
  label: string;
  /** Secondary line: the comuna a barrio is in, the barrios a comuna groups. */
  meta: string;
  /** What the shading and the sort order are based on. `null` where the source
   * withheld the figure — not zero. */
  value: number | null;
  /** The headline figure, pre-formatted. Not necessarily a rendering of
   * `value`: the rent map shades by price per m² so that one scale can serve
   * all three unit sizes, while printing the monthly rent, which is the number
   * a reader came for. Within any one view the two rank identically, so the
   * colour never contradicts the figure beside it. */
  display: string | null;
  /** An optional second figure, shown under `display` in the tooltip and in its
   * own table column. `null` where there is none to show. */
  sub?: string | null;
  /** `sub` as the table prints it, where the column's heading already says
   * what the tooltip has to spell out. */
  subCell?: string;
};

export type MapView = {
  /** Which of the wrapper's path sets to draw. The wrapper decides what the
   * legal values are — "barrios" and "comunas" for CABA, "partidos" for PBA. */
  geo: string;
  regions: MapRegion[];
  /** The line under the heading, describing *this* cut. */
  stat: string;
  /** The coverage sentence for this cut — how many regions are shaded. */
  note: string;
  /** The scale of this cut, where two cuts measure different things: a share of
   * homes and a count per hundred have no classes in common. The map's own
   * `breaks` and `legend` otherwise. */
  breaks?: number[];
  legend?: { label: string }[];
  /** What this cut's value column holds, for the same reason. */
  valueHeader?: string;
  /** The part of the drawing to show, for a cut that zooms in. */
  viewBox?: string;
  /** Which regions the table lists, highest first, and what to say about it.
   * All of them otherwise. For a map of five hundred regions, whose table would
   * be longer than the page. */
  table?: { ids: readonly string[]; note: string };
};

export type MapDimension = {
  name: string;
  /** Spoken label for the control. */
  label: string;
  options: { value: string; label: string }[];
};

/** Class index 0-5 → the ramp step defined in globals.css. */
const SHADE = [
  "var(--choro-1)",
  "var(--choro-2)",
  "var(--choro-3)",
  "var(--choro-4)",
  "var(--choro-5)",
  "var(--choro-6)",
];

/** Where the ramp gets dark enough that ink stops working on it — used for the
 * legend swatch labels, the only text drawn on the colours. */
const DARK_FROM = 4;

/** `lo` wins when the range is inverted, which is what happens when the tooltip
 * is wider than the map — on a narrow phone with a comuna's long list of
 * barrios. Pinning it to the left edge beats centring it on a negative middle. */
const clamp = (v: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(v, Math.max(lo, hi)));

function BotonZoom({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      // Not `disabled`: the button that was just pressed would lose the
      // keyboard's focus on the last step.
      aria-disabled={disabled}
      className={cn(
        "flex size-9 items-center justify-center border-line text-ink not-first:border-t sm:size-8",
        disabled ? "cursor-default text-muted/50" : "hover:bg-paper",
      )}
    >
      {children}
    </button>
  );
}

export function Mapa({
  paths: geoPaths,
  viewBox,
  backdrop,
  title,
  dimensions,
  initial,
  views,
  breaks,
  legend,
  noDataLabel,
  dataDate,
  columns,
  ariaLabel,
  guide,
  controls,
  onRegionClick,
}: {
  /** Path sets by geo id — `paths[view.geo][region.id]` is an SVG `d`. */
  paths: Record<string, Record<string, string>>;
  /** The box every path set is drawn in. One per wrapper, shared by its geos,
   * which is what lets a switch swap them without the territory moving. */
  viewBox: string;
  /** An inert silhouette drawn under the regions — CABA on the GBA map, which
   * is the hole in the middle of the conurbano and is not part of the province
   * this page is about. Not hoverable and not in the table. */
  backdrop?: { d: string; label: string };
  title: string;
  /** One or two switches. The view key is their values joined by "-", in this
   * order — the caller builds `views` to match. */
  dimensions: MapDimension[];
  initial: Record<string, string>;
  views: Record<string, MapView>;
  /** Upper bounds of the shading classes; `SHADE.length - 1` of them. */
  breaks: number[];
  /** One label per class, lowest first. */
  legend: { label: string }[];
  noDataLabel: string;
  /** Which period the shading is of. Printed against the map rather than only
   * in the small print, because "how old is this?" is the first question a
   * price map has to answer and the reader shouldn't have to hunt for it. */
  dataDate: string;
  /** `sub` opts the table into a second value column, and the tooltip into a
   * second figure. Omit it and neither appears. */
  columns: { region: string; value: string; sub?: string };
  ariaLabel: string;
  /** Lines that belong to the drawing and to no region: the frame of an inset
   * and what ties it to its place. */
  guide?: string;
  /** Extra controls beside the switches, for a wrapper with a state of its
   * own. */
  controls?: ReactNode;
  /** A mouse click on a region. Not a tap: a tap is how a phone reads the
   * tooltip, and it cannot mean two things. */
  onRegionClick?: (id: string) => void;
}) {
  const uid = useId();
  const [picked, setPicked] = useState(initial);
  const [hovered, setHovered] = useState<string | null>(null);
  /** Cursor position inside the map box, plus the box's own width, for the
   * tooltip. `null` whenever the pointer isn't over the map — which is also how
   * hovering a *table* row highlights its region without summoning a tooltip
   * out in the table. */
  const [pointer, setPointer] = useState<{
    x: number;
    y: number;
    boxWidth: number;
  } | null>(null);
  /** Set while a *touch* is what put the tooltip on screen.
   *
   * A touch pointer is destroyed the moment the finger lifts, and the browser
   * fires pointerleave as it goes — the same event a mouse sends when it leaves
   * the map. Handled alike, a tap showed the tooltip and took it away again
   * inside the same gesture. So the leave is only obeyed for a mouse, and a
   * touch-opened tooltip is dismissed by the two things that actually mean the
   * reader is done with it: a tap somewhere else, or the gesture turning into a
   * scroll. Nothing here runs for a mouse. */
  const [touched, setTouched] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!touched) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current?.contains(e.target as Node)) return;
      setTouched(false);
      setPointer(null);
      setHovered(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [touched]);

  // The tooltip is centred on the cursor, so keeping it inside the figure needs
  // its width — and that can't be assumed. A barrio's is "Palermo · Comuna 14",
  // a comuna's is the whole list of barrios it groups, several times longer.
  // Measured after paint rather than guessed at.
  const tipRef = useRef<HTMLDivElement>(null);
  const [tipWidth, setTipWidth] = useState(0);
  useLayoutEffect(() => {
    if (tipRef.current) setTipWidth(tipRef.current.offsetWidth);
  }, [hovered]);

  const key = dimensions.map((d) => picked[d.name]).join("-");
  const view =
    views[key] ?? views[dimensions.map((d) => initial[d.name]).join("-")];

  const paths = geoPaths[view.geo];

  const box = view.viewBox ?? viewBox;
  const alMover = useCallback(() => {
    setPointer(null);
    setHovered(null);
  }, []);
  const maximo = maximoPara(view.regions.length);
  const { svgRef, zoom, enMovimiento, porBoton, reiniciar } = useMapaZoom({
    viewBox: box,
    maximo,
    alMover,
  });
  const cerca = zoom.k > 1;
  const enRegion = cerca ? undefined : onRegionClick;
  // 16 units on the city maps, about a thousand units tall; the same stripe on
  // screen for a drawing in bigger numbers.
  const tile = Math.max(16, Math.round(Number(box.split(" ")[3]) / 90));
  const cuts = view.breaks ?? breaks;
  const classes = view.legend ?? legend;

  /** Dearest first, with the withheld regions last — they have no rank, so they
   * are listed rather than ordered. */
  const sorted = useMemo(() => {
    const withValue = view.regions.filter((r) => r.value !== null);
    const without = view.regions.filter((r) => r.value === null);
    withValue.sort((a, b) => (b.value as number) - (a.value as number));
    const all = [...withValue, ...without];
    const listed = view.table && new Set(view.table.ids);
    return listed ? all.filter((r) => listed.has(r.id)) : all;
  }, [view]);

  /** Kept between renders: the tooltip follows the pointer, and a country of
   * departments is too much to go over again on every pixel of it. */
  const shapes = useMemo(() => {
    const classOf = (value: number): number => {
      const i = cuts.findIndex((b) => value < b);
      return i === -1 ? cuts.length : i;
    };
    return view.regions.map((r) => {
      const d = paths[r.id];
      if (!d) return null;
      return (
        <path
          key={r.id}
          d={d}
          fill={
            r.value === null ? `url(#${uid}-none)` : SHADE[classOf(r.value)]
          }
          stroke="var(--card)"
          strokeWidth={0.8}
          vectorEffect="non-scaling-stroke"
          onPointerEnter={() => {
            if (!enMovimiento()) setHovered(r.id);
          }}
          // A touch is implicitly captured by whichever path it went down
          // on, which stops pointerenter firing for any other — the
          // highlight would stay stuck on the first barrio touched while
          // the tooltip followed the finger across the city. Released,
          // hit-testing carries on and dragging explores the map.
          onPointerDown={(e) => {
            if (
              e.pointerType !== "mouse" &&
              e.currentTarget.hasPointerCapture(e.pointerId)
            ) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            setHovered(r.id);
          }}
          onClick={
            enRegion &&
            ((e) => {
              if ((e.nativeEvent as PointerEvent).pointerType === "mouse") {
                enRegion(r.id);
              }
            })
          }
          className={
            cerca ? "" : enRegion ? "cursor-pointer" : "cursor-default"
          }
        />
      );
    });
  }, [view, paths, cuts, uid, enRegion, cerca, enMovimiento]);

  const active = hovered ? view.regions.find((r) => r.id === hovered) : null;

  /** The text half of the figure. The third column exists only when the caller
   * named one, which is what `sub` opting in means on both this and the
   * tooltip. */
  const tableColumns: DataColumn<MapRegion>[] = [
    {
      header: columns.region,
      cell: (r) => (
        <>
          <span className="text-ink">{r.label}</span>
          {r.meta && <span className="text-muted"> · {r.meta}</span>}
        </>
      ),
    },
    {
      header: view.valueHeader ?? columns.value,
      numeric: true,
      cellClassName: (r) => (r.display ? "text-ink" : "text-muted"),
      cell: (r) => r.display ?? noDataLabel,
    },
    ...(columns.sub
      ? [
          {
            header: columns.sub,
            numeric: true,
            headClassName: "pl-3",
            cellClassName: "pl-3 text-muted",
            cell: (r: MapRegion) => r.subCell ?? r.sub ?? "—",
          },
        ]
      : []),
  ];

  const track = (e: React.PointerEvent<HTMLDivElement>) => {
    if (enMovimiento()) return;
    const box = e.currentTarget.getBoundingClientRect();
    setPointer({
      x: e.clientX - box.left,
      y: e.clientY - box.top,
      boxWidth: box.width,
    });
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h3 className="font-mono text-micro uppercase tracking-label-wide text-muted m-0 scroll-mt-24">
            {title}
          </h3>
          {/* Always the summary. Pointing at a region used to replace this
              line, which meant the one figure a reader might be comparing
              against vanished exactly when they went looking for something to
              compare — the region's own value belongs in the tooltip. */}
          <p className="font-prose text-xs text-muted mt-1.5 opacity-85 leading-[1.6]">
            {view.stat}
          </p>
        </div>
        {/* Not `flex-none`: that sizes the group to its content, so on a phone
            it stays wider than the column and pushes the whole page into a
            horizontal scroll instead of letting its own wrap take over. */}
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          {dimensions.map((d) => (
            <SegmentedControl
              key={d.name}
              label={d.label}
              options={d.options}
              value={picked[d.name]}
              onChange={(v) => setPicked((p) => ({ ...p, [d.name]: v }))}
            />
          ))}
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-x-1 gap-y-1.5 mb-3 list-none p-0 m-0">
        {classes.map((entry, i) => (
          <li
            key={entry.label}
            className={cn(
              "font-mono text-[10px] leading-none px-1.5 py-[5px] border border-line/60",
              i >= DARK_FROM ? "text-paper" : "text-ink",
            )}
            style={{ background: SHADE[i] }}
          >
            {entry.label}
          </li>
        ))}
        <li className="font-mono text-[10px] leading-none px-1.5 py-[5px] border border-line/60 text-ink relative">
          <span
            aria-hidden
            className="absolute inset-0"
            style={{
              background: `var(--choro-none)`,
              backgroundImage: `repeating-linear-gradient(45deg, transparent 0 3px, var(--choro-none-line) 3px 4px)`,
            }}
          />
          <span className="relative">{noDataLabel}</span>
        </li>
      </ul>

      <div
        ref={boxRef}
        className="relative"
        onPointerMove={track}
        // A tap need not produce a pointermove at all, so the position the
        // tooltip is placed at has to be taken on the way down as well.
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") setTouched(true);
          track(e);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "mouse") return;
          setPointer(null);
          setHovered(null);
        }}
        // The finger started scrolling the page: the touch is no longer about
        // the map, and the tooltip would otherwise ride along with it.
        onPointerCancel={() => {
          setTouched(false);
          setPointer(null);
          setHovered(null);
        }}
      >
        <svg
          ref={svgRef}
          viewBox={box}
          role="img"
          aria-label={ariaLabel}
          className={cn(
            "w-full h-auto max-h-[70vh] block mx-auto select-none",
            // A country of departments gets some more of the screen.
            view.regions.length > 100 && "sm:max-h-[82vh]",
            // `pan-x pan-y` and not `auto`: one finger scrolls the page as
            // ever, and two are left for the map instead of the browser's own
            // zoom.
            cerca
              ? "touch-none cursor-grab active:cursor-grabbing"
              : "touch-pan-x touch-pan-y",
          )}
        >
          <defs>
            {/* Sized in viewBox units, which are ~0.5 px at the width this map
                is drawn: a 6-unit tile came out under 2 px and read as flat
                grey, which is exactly the confusion with "cheapest" the hatch
                exists to prevent. 16 units is a ~7 px stripe at desktop width
                and still legible on a phone. */}
            <pattern
              id={`${uid}-none`}
              width={tile}
              height={tile}
              patternUnits="userSpaceOnUse"
              // The stripes stay the width they are on screen.
              patternTransform={`rotate(45) scale(${1 / zoom.k})`}
            >
              <rect width={tile} height={tile} fill="var(--choro-none)" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={tile}
                stroke="var(--choro-none-line)"
                strokeWidth={(tile * 5) / 16}
              />
            </pattern>
          </defs>

          <g transform={`translate(${zoom.x} ${zoom.y}) scale(${zoom.k})`}>
            {/* Before the regions, so a shared border is painted over by the
                region that owns it rather than by the backdrop. `<title>` is what
                a screen reader gets for the one shape on the map that has no row
                in the table below. */}
            {backdrop && (
              <path
                d={backdrop.d}
                fill="var(--choro-backdrop)"
                stroke="none"
                pointerEvents="none"
              >
                <title>{backdrop.label}</title>
              </path>
            )}

            {shapes}

            {guide && (
              <path
                d={guide}
                fill="none"
                stroke="var(--choro-backdrop)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}

            {/* The hover highlight, drawn after every region rather than as a
                stroke on the hovered one.

                SVG has no z-index — paint order is document order — so an outline
                on a path in the middle of the list is painted over by whichever
                neighbours come after it. That showed up as a border that appeared
                on some sides of a barrio and not others, depending only on where
                it happened to sit in the list. Drawn last, a translucent ink wash
                is on top of everything by construction, and it darkens the hatched
                "sin dato" regions exactly as readably as the shaded ones, which a
                per-class darker fill could not. */}
            {hovered && paths[hovered] && (
              <path
                d={paths[hovered]}
                fill="var(--ink)"
                fillOpacity={0.26}
                stroke="var(--ink)"
                strokeOpacity={0.75}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
          </g>
        </svg>

        <div
          className="absolute right-0 bottom-0 z-[5] flex flex-col border border-line bg-card"
          // Over the map but not of it: pressing one is not pointing at the
          // region behind.
          onPointerMove={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerEnter={alMover}
        >
          <BotonZoom
            label="Acercar el mapa"
            onClick={() => porBoton(2)}
            disabled={zoom.k >= maximo}
          >
            <Plus size={15} aria-hidden />
          </BotonZoom>
          <BotonZoom
            label="Alejar el mapa"
            onClick={() => porBoton(1 / 2)}
            disabled={!cerca}
          >
            <Minus size={15} aria-hidden />
          </BotonZoom>
          <BotonZoom
            label="Ver el mapa entero"
            onClick={reiniciar}
            disabled={!cerca}
          >
            <Maximize size={13} aria-hidden />
          </BotonZoom>
        </div>

        {/* Follows the cursor instead of living in a fixed slot: on a map the
            thing you are pointing at is where your eye already is. */}
        {active && pointer && (
          <div
            ref={tipRef}
            role="status"
            aria-live="polite"
            // `w-max` is load-bearing: without an intrinsic width, an absolutely
            // positioned box shrink-to-fits against the *right edge of its
            // container*, so a tooltip near the east of the city collapsed into
            // a 58 px column — and that squeezed width then fed back into the
            // clamp below, pinning it there. Sized by its content instead,
            // capped, and only then positioned.
            className="rounded-md pointer-events-none absolute z-10 w-max max-w-[15rem] -translate-x-1/2 -translate-y-full border border-line bg-card px-2 py-1 font-mono text-[11px] leading-snug shadow-pop"
            style={{
              left: clamp(
                pointer.x,
                tipWidth / 2,
                pointer.boxWidth - tipWidth / 2,
              ),
              top: pointer.y - 10,
            }}
          >
            <div>
              <span className="text-ink">{active.label}</span>
              {active.meta && (
                <span className="text-muted"> · {active.meta}</span>
              )}
            </div>
            <div className="text-ink">
              {active.display ?? noDataLabel}
              {active.sub && (
                <span className="text-muted"> · {active.sub}</span>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="font-prose text-[11.5px] text-muted mt-2 mb-0 leading-[1.6] opacity-85">
        <span className="pointer-coarse:hidden">
          Acercá el mapa con la rueda del mouse y arrastralo para moverte.
        </span>
        <span className="hidden pointer-coarse:inline">
          Acercá el mapa con dos dedos y arrastralo con uno para moverte.
        </span>
      </p>

      <p className="font-mono text-micro uppercase tracking-label-wide text-muted mt-3">
        {dataDate}
      </p>

      <p className="font-prose text-[11.5px] text-muted mt-2 leading-[1.6] opacity-85">
        {view.note}
      </p>

      {view.table && (
        <p className="font-prose text-xs text-ink mt-4 mb-0 leading-[1.6]">
          {view.table.note}
        </p>
      )}

      <DataTable
        className={view.table ? "mt-2" : "mt-4"}
        rows={sorted}
        rowKey={(r) => r.id}
        // Hovering a row highlights its region on the map above, which is the
        // whole reason the table is inside this client component rather than
        // rendered on the server beside it.
        rowProps={(r) => ({
          onMouseEnter: () => setHovered(r.id),
          onMouseLeave: () => setHovered((h) => (h === r.id ? null : h)),
          className: cn(hovered === r.id && "bg-paper"),
        })}
        columns={tableColumns}
      />
    </div>
  );
}
