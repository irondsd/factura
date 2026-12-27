"use client";

import { LineChart, Scatter, ScatterChart, ZAxis } from "recharts";
import {
  ACCENT,
  BaseAxis,
  ChartHead,
  ChartTooltip,
  Grid,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
  activeDot,
  pct1,
  pctAxis,
  ranked,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import {
  type Band,
  type Marker,
  Markers,
  ShadedBand,
} from "@/components/figures/chart-marks";
import {
  FitCurve,
  axisTitle,
  tightScale,
} from "@/components/figures/chart-scatter";
import { Legend, useHiddenSet } from "@/components/charts/primitives";
import { niceTicks } from "@/lib/svg-chart";

// The interactive halves of the three figures on
// /estadisticas/rentabilidad-alquiler-caba. The `<figure>` shells — captions,
// source notes — stay in the server components that render these.
//
// Three charts, three jobs, and they are separate because each answers a
// question the other two can't:
//
//   • `HistoriaChart`  when the return collapsed and when it came back;
//   • `TipoCambioChart`  how much of that shape is the exchange rate. It is the
//     methodology figure, and it is a *chart* rather than a paragraph because
//     the honest answer is "enormously between 2020 and 2024, and not at all
//     before or since", which is a shape;
//   • `DispersionChart`  why a cheap barrio yields more, as the scatter the
//     regression line is fitted to. Every point is a barrio, so the reader can
//     find theirs rather than take the slope on trust.

const usdAxis = (v: number) => `${Math.round(v / 100) / 10}k`;
const years = (v: number) => `${Math.round(v)} años`;

// ── 1. The history of the city's yield ─────────────────────────────────────

/** One quarter of the city series. `payback` travels with every point rather
 * than being derived in the tooltip: the two are the same fact in two units,
 * and a reader hovering a point wants the one they think in. */
export type HistoryRow = {
  key: string;
  label: string;
  title: string;
  value: number | null;
  payback: number | null;
  provisional: boolean;
};

function HistoryTip({ row }: { row: HistoryRow }) {
  if (row.value === null) return null;
  return (
    <TipCard
      width={200}
      title={
        <>
          {row.title}
          {row.provisional && " · provisorio"}
        </>
      }
    >
      <TipRow
        label="Rentabilidad bruta"
        value={pct1(row.value)}
        color={ACCENT}
        weight="strong"
      />
      {row.payback !== null && (
        <TipRow label="Repago" value={years(row.payback)} />
      )}
    </TipCard>
  );
}

export function HistoriaChart({
  title,
  rows,
  markers,
}: {
  title: string;
  rows: HistoryRow[];
  markers: Marker[];
}) {
  const values = rows
    .map((r) => r.value)
    .filter((v): v is number => v !== null);
  const scale = niceTicks(0, Math.max(...values));
  const min = rows.reduce((a, b) =>
    b.value !== null && (a.value === null || b.value < a.value) ? b : a,
  );
  const last = rows[rows.length - 1];

  return (
    <>
      <ChartHead
        title={title}
        stat={
          <>
            {/* The three numbers as text, so the figure carries data even before
              recharts has measured a box to draw into. */}
            <span className="text-ink">Rentabilidad bruta anual</span> · Mínimo{" "}
            {min.value !== null && pct1(min.value)} ({min.title}) · Último dato{" "}
            {last.value !== null && pct1(last.value)} ({last.title})
          </>
        }
      />

      <Plot className="h-[280px] sm:h-[320px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis
            dataKey="label"
            interval="preserveStartEnd"
            minTickGap={44}
          />
          <ValueAxis width={52} scale={scale} tickFormatter={pctAxis} />
          <Markers of={markers} />
          <ChartTooltip<HistoryRow>>
            {(row) => <HistoryTip row={row} />}
          </ChartTooltip>
          <SeriesLine dataKey="value" color={ACCENT} />
        </LineChart>
      </Plot>
    </>
  );
}

// ── 2. The same series under three exchange rates ──────────────────────────

export type RateSeries = { id: string; label: string; color: string };

export type RateRow = { key: string; label: string; title: string } & Record<
  string,
  string | number | null
>;

function RateTip({
  row,
  rates,
  hidden,
}: {
  row: RateRow;
  rates: RateSeries[];
  hidden: Set<string>;
}) {
  const shown = ranked(row, rates, hidden);
  if (shown.length === 0) return null;
  return (
    <TipCard title={row.title} width={230}>
      {shown.map((r) => (
        <TipRow
          key={r.id}
          label={r.label}
          value={pct1(r.value)}
          color={r.color}
          weight="medium"
        />
      ))}
    </TipCard>
  );
}

/** The city's yield computed three times, once per exchange rate.
 *
 * The shaded band is the exchange control — the years the three rates were
 * three different numbers. Drawn rather than described because the point of the
 * figure is that the lines coincide outside it and fan out inside it, and a
 * band makes "outside" and "inside" visible without the reader having to know
 * the dates. */
export function TipoCambioChart({
  rows,
  rates,
  band,
}: {
  rows: RateRow[];
  rates: RateSeries[];
  /** The exchange control, or `null` if it falls outside the series. */
  band: Band | null;
}) {
  const { hidden, toggle } = useHiddenSet();

  const all = rows.flatMap((r) =>
    rates.map((s) => r[s.id]).filter((v): v is number => typeof v === "number"),
  );
  const scale = niceTicks(0, Math.max(...all));

  return (
    <>
      <Plot className="h-[280px] sm:h-[330px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          {band && <ShadedBand {...band} />}
          <BaseAxis
            dataKey="label"
            interval="preserveStartEnd"
            minTickGap={44}
          />
          <ValueAxis width={52} scale={scale} tickFormatter={pctAxis} />
          <ChartTooltip<RateRow>>
            {(row) => <RateTip row={row} rates={rates} hidden={hidden} />}
          </ChartTooltip>
          {rates.map((r) => (
            <SeriesLine
              key={r.id}
              dataKey={r.id}
              name={r.label}
              color={r.color}
              strokeWidth={1.75}
              activeDot={activeDot(r.color, 3)}
              hide={hidden.has(r.id)}
            />
          ))}
        </LineChart>
      </Plot>

      <Legend
        className="mt-3"
        items={rates.map((r) => ({ id: r.id, label: r.label, color: r.color }))}
        hidden={hidden}
        onToggle={toggle}
      />
      <p className="font-mono text-micro text-muted mt-2 opacity-80">
        Toca un tipo de cambio de la lista para ocultarlo o volver a mostrarlo.
      </p>
    </>
  );
}

// ── 3. Price against yield, one point per barrio ───────────────────────────

export type Point = {
  id: string;
  label: string;
  /** Sale price, USD/m² — the x axis. */
  price: number;
  /** Gross yield, % — the y axis. */
  value: number;
  payback: number;
};

function PointTip({ p }: { p: Point }) {
  return (
    <TipCard width={210} title={p.label}>
      <TipRow
        label="Rentabilidad"
        value={pct1(p.value)}
        swatch={false}
        weight="strong"
      />
      <TipRow label="Repago" value={years(p.payback)} swatch={false} />
      <TipRow
        label="Precio del m²"
        value={
          <>
            US$ {p.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
          </>
        }
        swatch={false}
      />
    </TipCard>
  );
}

/** Sale price on x, yield on y, one dot per barrio, and the fitted curve.
 *
 * The curve is the elasticity from the data module drawn back over its own
 * points — not a second model. It is a straight line in logs and therefore
 * bends here, which is the honest way to show it: the page's claim is about
 * proportions, and a straight line on linear axes would be a different and
 * weaker claim. */
export function DispersionChart({
  points,
  fit,
}: {
  points: Point[];
  /** The fitted curve, already evaluated by the server component — the client
   * never re-does the regression, so the drawn line and the quoted β cannot
   * drift apart. */
  fit: { price: number; value: number }[];
}) {
  const prices = points.map((p) => p.price);
  const values = points.map((p) => p.value);
  const x = tightScale(prices, 0.06, 5);
  const y = tightScale(values, 0.08, 4);

  return (
    <Plot className="h-[300px] sm:h-[340px]">
      <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <Grid vertical />
        <BaseAxis
          type="number"
          dataKey="price"
          name="Precio del m²"
          domain={[x.lo, x.hi]}
          ticks={x.ticks}
          tickFormatter={usdAxis}
          label={axisTitle("Precio de venta, US$/m²")}
          height={44}
        />
        <ValueAxis
          type="number"
          dataKey="value"
          name="Rentabilidad"
          width={52}
          scale={y}
          tickFormatter={pctAxis}
        />
        <ZAxis range={[42, 42]} />
        <ChartTooltip<Point>>{(p) => <PointTip p={p} />}</ChartTooltip>
        {/* The fit first, so the barrios sit on top of it. */}
        <FitCurve points={fit} />
        <Scatter data={points} fill={ACCENT} isAnimationActive={false} />
      </ScatterChart>
    </Plot>
  );
}
