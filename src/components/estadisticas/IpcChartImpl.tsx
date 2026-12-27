"use client";

import { useState } from "react";
import { Bar, BarChart, LineChart, ReferenceLine } from "recharts";
import {
  ACCENT,
  AXIS,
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
import { Legend, useHiddenSet } from "@/components/charts/primitives";
import { Select } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";

// The interactive half of a statistics figure: the heading, the stat line, the
// year picker a monthly chart carries, and the plot. The `<figure>` shell around
// it — the caption and the source note — stays in the server component that
// renders this (./IpcViviendaChart.tsx).
//
// recharts, like the signed-in app's charts, so a hovered month gives its exact
// figure instead of a pixel the reader has to eyeball against an axis. It costs
// a client bundle on a page that is otherwise static, which is the trade: six
// years of monthly data is dense enough that a static picture can only show the
// shape, and the shape is not the number anyone came for.
//
// ── Why the header is in here rather than in the server component ──────────
// The stat line quotes the series the plot is *currently* drawing, and on a
// monthly chart that changes when the reader picks another year. Rendering it
// beside the picker is what keeps the two from contradicting each other. Nothing
// is lost to search: a client component is still server-rendered, so the initial
// HTML carries the heading, the picker and the opening year's figures — only the
// plot itself waits for the browser, because recharts has to measure a box
// before it can draw into one.

/** One plotted point. `label` goes on the axis, `title` in the tooltip — see the
 * note where these are built, in ./IpcViviendaChart.tsx.
 *
 * Every row carries *both* measures for its month, not just the one its chart
 * draws: the tooltip shows the pair, so a reader pointing at July 2024 sees the
 * 6,0 % the month moved and the 306,6 % the year did, together, and cannot take
 * one for the other. `value` is whichever of the two this chart plots.
 * `interanual` is absent for the first twelve months of the dataset, which have
 * no year-earlier month to compare against. */
export type Row = {
  key: string;
  label: string;
  title: string;
  value: number;
  mensual: number;
  interanual?: number;
};

export type Range = { min: number; max: number };

/** The name of what is being plotted, printed in the tooltip and at the head of
 * the stat line.
 *
 * Not decoration. An interannual reading of "306,6 %" against "julio de 2024",
 * with nothing saying which measure it is, reads as a monthly figure — and a
 * monthly figure of 306 % is absurd enough that a reader will conclude the chart
 * is broken rather than that they misread it. The measure travels with every
 * number this component prints. */
const MEASURE = {
  interanual: "Variación interanual",
  mensual: "Variación mensual",
} as const;

export type Measure = keyof typeof MEASURE;

/** Both measures of the hovered month. The one the chart is drawing gets the
 * filled swatch and the heavier type; the other is there for context and is
 * dressed to say so. */
function MonthTip({ row, measure }: { row: Row; measure: Measure }) {
  const line = (of: Measure, value: number) => (
    <TipRow
      label={MEASURE[of]}
      value={pct1(value)}
      color={ACCENT}
      outlined={of !== measure}
      weight={of === measure ? "strong" : "muted"}
    />
  );
  return (
    <TipCard title={row.title} width={210}>
      {line("mensual", row.mensual)}
      {/* Dropped rather than shown as a blank for the dataset's first year:
          there is no 2019 here to compare 2020 against, and an em dash beside a
          measure invites the reader to wonder which months are missing. */}
      {row.interanual !== undefined && line("interanual", row.interanual)}
    </TipCard>
  );
}

/** "junio de 2026" → "junio 2026", for the compact stat line. */
const shortTitle = (title: string) => title.replace(" de ", " ");

/** The figure's heading: its title, the three numbers that summarise whatever
 * the plot is showing, and — on a monthly chart — the year picker, sitting in
 * the top-right corner beside the title.
 *
 * The numbers are here rather than left to the plot because the plot is drawn in
 * the browser: without them the page would carry no figures at all as text, for
 * a crawler or for a reader whose JavaScript never arrives. They're also the
 * three a reader wants first. */
function Header({
  title,
  rows,
  measure,
  action,
}: {
  title: string;
  rows: Row[];
  measure: Measure;
  action?: React.ReactNode;
}) {
  const max = rows.reduce((a, b) => (b.value > a.value ? b : a));
  const min = rows.reduce((a, b) => (b.value < a.value ? b : a));
  const last = rows[rows.length - 1];

  return (
    <ChartHead
      title={title}
      stat={
        <>
          <span className="text-ink">{MEASURE[measure]}</span> · Máximo{" "}
          {pct1(max.value)} ({shortTitle(max.title)}) · Mínimo {pct1(min.value)}{" "}
          ({shortTitle(min.title)}) · Último dato {pct1(last.value)} (
          {shortTitle(last.title)})
        </>
      }
      pinned
    >
      {action}
    </ChartHead>
  );
}

/** The interannual line: the whole series, one point per month. */
export function InteranualChart({
  title,
  rows,
  range,
}: {
  title: string;
  rows: Row[];
  range: Range;
}) {
  const scale = niceTicks(range.min, range.max);
  return (
    <>
      <Header title={title} rows={rows} measure="interanual" />
      <Plot className="h-[260px] sm:h-[300px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis
            dataKey="label"
            interval="preserveStartEnd"
            // Wider than it looks like it needs to be: `minTickGap` is the
            // gap between tick *positions*, and it knows nothing about the
            // width of the text hung off them. "ene 21" is about 42px at this
            // size, so anything under ~50 prints labels that overlap.
            minTickGap={52}
          />
          <ValueAxis width={58} scale={scale} tickFormatter={pctAxis} />
          <ChartTooltip<Row>>
            {(row) => <MonthTip row={row} measure="interanual" />}
          </ChartTooltip>
          <SeriesLine dataKey="value" color={ACCENT} />
        </LineChart>
      </Plot>
    </>
  );
}

/** One region's line in the comparison chart. */
export type RegionSeries = { id: string; label: string; color: string };

/** A row of the comparison chart: one month, every region's value on it. */
export type MultiRow = { key: string; label: string; title: string } & Record<
  string,
  string | number
>;

function RegionsTip({
  row,
  regions,
  hidden,
}: {
  row: MultiRow;
  regions: RegionSeries[];
  hidden: Set<string>;
}) {
  const rows = ranked(row, regions, hidden);
  if (rows.length === 0) return null;
  return (
    <TipCard title={<>{row.title} · variación interanual</>} width={220}>
      {rows.map((r) => (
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

/** The six regions on one pair of axes, as interannual rates.
 *
 * Interannual and not the accumulated index, which is what "since 2020" would
 * literally want: see `multiple` in the data module for why that series can't be
 * drawn over this span. Interannual is also the measure the rest of the page is
 * in, so the lines here can be read against the per-region charts above.
 *
 * The legend toggles. Six lines that share an arc — they all spike in 2024 —
 * are genuinely hard to follow at the crossings, and being able to drop four of
 * them is worth more than any amount of colour tuning. It doubles as the
 * accommodation for a reader who can't separate the colours at all. */
export function ComparacionChart({
  rows,
  regions,
  range,
}: {
  rows: MultiRow[];
  regions: RegionSeries[];
  range: Range;
}) {
  const { hidden, toggle } = useHiddenSet();

  const scale = niceTicks(range.min, range.max);

  return (
    <>
      <Plot className="h-[300px] sm:h-[360px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis
            dataKey="label"
            interval="preserveStartEnd"
            minTickGap={52}
          />
          <ValueAxis width={58} scale={scale} tickFormatter={pctAxis} />
          <ChartTooltip<MultiRow>>
            {(row) => (
              <RegionsTip row={row} regions={regions} hidden={hidden} />
            )}
          </ChartTooltip>
          {regions.map((r) => (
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
        items={regions.map((r) => ({
          id: r.id,
          label: r.label,
          color: r.color,
        }))}
        hidden={hidden}
        onToggle={toggle}
      />
      <p className="font-mono text-micro text-muted mt-2 opacity-80">
        Toca una región de la lista para ocultarla o volver a mostrarla.
      </p>
    </>
  );
}

/** The monthly columns, one calendar year at a time, with the year picker.
 *
 * A year at a time because six years of months is seventy-eight columns three
 * pixels wide, which is a texture rather than a chart — you cannot point at
 * March 2024 in it, and pointing at a month is this figure's entire job.
 *
 * The y axis is shared by all seven regions *within the chosen year* (the server
 * passes one range per year), so the regions can be read against each other,
 * which is the comparison a single year invites. It is deliberately not shared
 * across years: this division moved by tenths of a point in 2020 and by forty in
 * 2024, and one axis for both would draw four of the seven years as a flat line
 * along the bottom. The axis is labelled and the tooltip is exact, so switching
 * year says what it changed. */
export function MensualChart({
  title,
  years,
  initialYear,
  byYear,
  ranges,
  label,
}: {
  title: string;
  years: number[];
  initialYear: number;
  /** Rows per year — every year is sent, so switching is instant and needs no
   * request. Seven years of twelve numbers is smaller than one chart's markup. */
  byYear: Record<number, Row[]>;
  ranges: Record<number, Range>;
  /** Accessible name for the picker. Each figure has its own, because "Año"
   * alone would give a screen reader seven identical controls. */
  label: string;
}) {
  const [year, setYear] = useState(initialYear);
  const rows = byYear[year] ?? [];
  const range = ranges[year] ?? { min: 0, max: 0 };
  const scale = niceTicks(range.min, range.max);

  return (
    <>
      <Header
        title={title}
        rows={rows}
        measure="mensual"
        action={
          <Select
            value={year}
            aria-label={label}
            onChange={(e) => setYear(Number(e.target.value))}
            className="py-1 px-2.5 pr-7 text-xs"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        }
      />

      <Plot className="h-[240px] sm:h-[280px]">
        <BarChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis dataKey="label" />
          <ValueAxis width={58} scale={scale} tickFormatter={pctAxis} />
          {/* The baseline, solid over the dashed grid: a month can fall below
                it, and which side of zero a column sits on is the first thing to
                read off this chart. */}
          <ReferenceLine y={0} stroke={AXIS} />
          <ChartTooltip<Row> cursor={{ fill: "var(--line)", fillOpacity: 0.3 }}>
            {(row) => <MonthTip row={row} measure="mensual" />}
          </ChartTooltip>
          <Bar
            dataKey="value"
            fill={ACCENT}
            maxBarSize={38}
            isAnimationActive={false}
          />
        </BarChart>
      </Plot>
    </>
  );
}
