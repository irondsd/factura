"use client";

import { Bar, BarChart, Line, LineChart } from "recharts";
import {
  ACCENT,
  BaseAxis,
  ChartHead,
  ChartTooltip,
  Grid,
  MUTED,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
  yearOf,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import {
  type Band,
  type Marker,
  Markers,
  ShadedBand,
} from "@/components/figures/chart-marks";
import { niceTicks } from "@/lib/svg-chart";

// The interactive halves of the two time-series figures on
// /estadisticas/historia-oferta-alquiler-caba. The `<figure>` shells — captions
// and source notes — stay in the server components that render these, and so
// does every number: these take rows that are already shaped and already
// formatted, so the axis and the tooltip can never round a figure differently
// from the prose beside them.
//
// Two charts, and the second one exists to check the first. `SerieChart` draws
// the supply series IDECBA publishes; `CoberturaChart` draws something IDECBA
// does not publish at all — how many barrios cleared its minimum listing count
// for a rent to be averaged, which we can only count because we parse every
// quarter of the price tables. They are different instruments reading the same
// market, and the argument of the page is that they agree.

// ── 1. The city's advertised offer, month by month ─────────────────────────

/** One month. `units` and `avg` are plotted; the three strings beside them are
 * what the tooltip prints, formatted upstream by the data module. */
export type SerieRow = {
  period: string;
  title: string;
  units: number;
  unitsLabel: string;
  m2Label: string;
  /** The twelve-month mean, `null` for the first eleven months. */
  avg: number | null;
  avgLabel: string | null;
  provisional: boolean;
};

function SerieTip({ row }: { row: SerieRow }) {
  return (
    <TipCard
      width={220}
      title={
        <>
          {row.title}
          {row.provisional && " · provisorio"}
        </>
      }
    >
      <TipRow
        label="En el mes"
        value={row.unitsLabel}
        color={MUTED}
        weight="strong"
      />
      <TipRow label="Superficie" value={row.m2Label} />
      {row.avgLabel && (
        <TipRow
          label="Promedio 12 meses"
          value={row.avgLabel}
          color={ACCENT}
          weight="strong"
        />
      )}
    </TipCard>
  );
}

export function SerieChart({
  title,
  stat,
  rows,
  markers,
  band,
}: {
  title: string;
  /** The figures as text, so the page carries them even before recharts has
   * measured a box to draw into. */
  stat: React.ReactNode;
  rows: SerieRow[];
  markers: Marker[];
  band: Band | null;
}) {
  const scale = niceTicks(0, Math.max(...rows.map((r) => r.units)));
  // One tick per January, thinned by recharts where they don't fit. Explicit
  // rather than left to `interval`, which would otherwise land ticks on
  // arbitrary months and print the same year twice.
  const xTicks = rows
    .filter((r) => r.period.endsWith("-01"))
    .map((r) => r.period);

  return (
    <>
      <ChartHead title={title} stat={stat} />

      <Plot className="h-[300px] sm:h-[360px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          {band && <ShadedBand {...band} />}
          <BaseAxis
            dataKey="period"
            ticks={xTicks}
            tickFormatter={yearOf}
            interval="preserveStartEnd"
            minTickGap={26}
          />
          <ValueAxis
            width={52}
            scale={scale}
            tickFormatter={(v: number) => v.toLocaleString("es-AR")}
          />
          <Markers of={markers} />
          <ChartTooltip<SerieRow>>
            {(row) => <SerieTip row={row} />}
          </ChartTooltip>
          {/* The raw months first and thin, so the smoothed line reads as the
                summary of them rather than as a rival series. */}
          <Line
            type="linear"
            dataKey="units"
            stroke={MUTED}
            strokeWidth={1}
            strokeOpacity={0.45}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          <SeriesLine dataKey="avg" color={ACCENT} />
        </LineChart>
      </Plot>
    </>
  );
}

// ── 2. How many barrios could be priced at all ─────────────────────────────

export type CoberturaRow = {
  period: string;
  /** "2023 T3" — the axis label and the tooltip's heading. */
  title: string;
  withData: number;
  total: number;
};

function CoberturaTip({ row }: { row: CoberturaRow }) {
  return (
    <TipCard width={210} title={row.title}>
      <TipRow
        label="Con precio publicado"
        value={
          <>
            {row.withData} de {row.total}
          </>
        }
        color={ACCENT}
        weight="strong"
      />
      <TipRow label="Sin avisos suficientes" value={row.total - row.withData} />
    </TipCard>
  );
}

/** Bars, not a line: this is a count of barrios in a quarter, and the gap
 * between one bar and the next is a quarter in which the number was not
 * measured continuously. A line would draw an interpolation nobody observed. */
export function CoberturaChart({
  rows,
  markers,
}: {
  rows: CoberturaRow[];
  markers: Marker[];
}) {
  const total = rows[0]?.total ?? 48;
  // Quarters of the whole, so the reader can see "about half" without doing
  // arithmetic against an axis that stops at a round 50.
  const ticks = [0, total / 4, total / 2, (total * 3) / 4, total];

  return (
    <Plot className="h-[260px] sm:h-[300px]">
      <BarChart data={rows} margin={PLOT_MARGIN}>
        <Grid />
        <BaseAxis
          dataKey="period"
          tickFormatter={yearOf}
          ticks={rows
            .filter((r) => r.period.endsWith("Q1"))
            .map((r) => r.period)}
          interval="preserveStartEnd"
          minTickGap={26}
        />
        <ValueAxis width={52} scale={{ ticks, lo: 0, hi: total }} />
        <Markers of={markers} />
        <ChartTooltip<CoberturaRow> cursor="bar">
          {(row) => <CoberturaTip row={row} />}
        </ChartTooltip>
        <Bar dataKey="withData" fill={ACCENT} isAnimationActive={false} />
      </BarChart>
    </Plot>
  );
}
