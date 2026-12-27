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
  LineKey,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
  activeDot,
  pct1,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import { SegmentedControl } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";

// The interactive halves of the two time figures on /estadisticas/delitos-caba.
// The `<figure>` shells — captions and source notes — stay in the server
// components that render these, and so does every formatted number: these take
// rows that are already shaped and already formatted, so an axis can never round
// a figure differently from the prose beside it.
//
//   HistoriaChart   ten years of the city series, one line per category, with a
//                   switch between "cada 1.000 habitantes" and the raw count.
//   HoraChart       what hour of the day each kind of crime happens at, as a
//                   share of its own day — which is the only way robos and
//                   hurtos, two series of very different size, fit on one axis.

/** Drawn in this order, and coloured from the choropleth ramp so the lines
 * belong to the same visual system as the map further up the page. */
const SERIES = [
  { key: "total", label: "Todos", color: ACCENT },
  { key: "robos", label: "Robos", color: "var(--choro-6)" },
  { key: "hurtos", label: "Hurtos", color: "var(--choro-4)" },
  { key: "personas", label: "Contra las personas", color: "var(--choro-3)" },
] as const;

type SeriesKey = (typeof SERIES)[number]["key"];

// ── 1. Ten years of the city ───────────────────────────────────────────────

/** One year. Every series carries both readings and both labels, so the switch
 * changes what is plotted without any of it being recomputed here. */
export type HistoriaRow = {
  year: number;
  rate: Record<SeriesKey, number>;
  count: Record<SeriesKey, number>;
  rateLabel: Record<SeriesKey, string>;
  countLabel: Record<SeriesKey, string>;
};

type Unit = "rate" | "count";

const UNITS: { value: Unit; label: string }[] = [
  { value: "rate", label: "cada 1.000" },
  { value: "count", label: "hechos" },
];

/** Recharts wants one flat object per point, so the selected unit is projected
 * onto the series keys just before it is handed over. */
type Plotted = { year: number; row: HistoriaRow } & Record<SeriesKey, number>;

function HistoriaTip({ point, unit }: { point: Plotted; unit: Unit }) {
  const labels = unit === "rate" ? point.row.rateLabel : point.row.countLabel;
  return (
    <TipCard width={230} title={point.year}>
      {SERIES.map((s) => (
        <TipRow
          key={s.key}
          label={s.label}
          value={labels[s.key]}
          color={s.color}
          weight="strong"
        />
      ))}
    </TipCard>
  );
}

export function HistoriaChart({
  title,
  statRate,
  statCount,
  rows,
}: {
  title: string;
  /** The figures as text, one line per unit, so the page carries them in its
   * HTML before recharts has measured anything — and so the line under the
   * heading can never describe the other view. */
  statRate: React.ReactNode;
  statCount: React.ReactNode;
  rows: HistoriaRow[];
}) {
  const [unit, setUnit] = useState<Unit>("rate");

  const data: Plotted[] = rows.map((row) => ({
    year: row.year,
    row,
    ...(Object.fromEntries(
      SERIES.map((s) => [s.key, row[unit][s.key]]),
    ) as Record<SeriesKey, number>),
  }));

  const values = data.flatMap((d) => SERIES.map((s) => d[s.key]));
  const scale = niceTicks(0, Math.max(...values), 5);

  return (
    <>
      <ChartHead title={title} stat={unit === "rate" ? statRate : statCount}>
        <SegmentedControl
          label="Unidad"
          options={UNITS}
          value={unit}
          onChange={setUnit}
        />
      </ChartHead>

      <LineKey of={SERIES} />

      <Plot className="h-[300px] sm:h-[360px]">
        <LineChart data={data} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis
            dataKey="year"
            interval="preserveStartEnd"
            minTickGap={20}
          />
          <ValueAxis
            width={unit === "count" ? 60 : 40}
            scale={scale}
            tickFormatter={(v: number) =>
              v >= 1000 ? `${v / 1000} k` : v.toLocaleString("es-AR")
            }
          />
          <ChartTooltip<Plotted>>
            {(point) => <HistoriaTip point={point} unit={unit} />}
          </ChartTooltip>
          {SERIES.map((s) => (
            <SeriesLine
              key={s.key}
              dataKey={s.key}
              color={s.color}
              activeDot={activeDot(s.color, 3)}
            />
          ))}
        </LineChart>
      </Plot>
    </>
  );
}

// ── 2. What time of day ────────────────────────────────────────────────────

/** One hour of the day. Each value is that hour's share of its own category's
 * day, as a percentage — so the two categories are comparable in shape even
 * though one is three times the size of the other. */
export type HoraRow = {
  hour: number;
  label: string;
  robos: number;
  hurtos: number;
  personas: number;
};

const HORA_SERIES = [
  { key: "robos", label: "Robos", color: "var(--choro-6)" },
  { key: "hurtos", label: "Hurtos", color: "var(--choro-4)" },
  { key: "personas", label: "Contra las personas", color: "var(--choro-3)" },
] as const;

type HoraKey = (typeof HORA_SERIES)[number]["key"];

function HoraTip({ row }: { row: HoraRow }) {
  return (
    <TipCard width={230} title={row.label}>
      {HORA_SERIES.map((s) => (
        <TipRow
          key={s.key}
          label={s.label}
          value={pct1(row[s.key])}
          color={s.color}
          weight="strong"
        />
      ))}
    </TipCard>
  );
}

export function HoraChart({
  title,
  stat,
  rows,
  /** The share an hour would carry if the day were flat, as a percentage.
   * Drawn as the reference the bars are read against — everything above it is
   * an hour that carries more than its share of the day. */
  flat,
}: {
  title: string;
  stat: React.ReactNode;
  rows: HoraRow[];
  flat: number;
}) {
  const [shown, setShown] = useState<HoraKey>("robos");
  const series = HORA_SERIES.find((s) => s.key === shown)!;
  const scale = niceTicks(
    0,
    Math.max(...rows.flatMap((r) => HORA_SERIES.map((s) => r[s.key]))),
    5,
  );

  return (
    <>
      <ChartHead title={title} stat={stat}>
        <SegmentedControl
          label="Tipo de delito"
          options={HORA_SERIES.map((s) => ({
            value: s.key,
            label: s.key === "personas" ? "Personas" : s.label,
          }))}
          value={shown}
          onChange={setShown}
        />
      </ChartHead>

      {/* One scale for all three, so switching shows a real difference in shape
          rather than three identically-tall pictures. */}
      <Plot className="h-[260px] sm:h-[300px]">
        <BarChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis
            dataKey="hour"
            interval={2}
            tickFormatter={(v: number) => `${v}`}
          />
          <ValueAxis
            width={36}
            scale={scale}
            tickFormatter={(v: number) => `${v} %`}
          />
          <ReferenceLine y={flat} stroke={AXIS} strokeWidth={1.5} />
          <ChartTooltip<HoraRow> cursor="bar">
            {(row) => <HoraTip row={row} />}
          </ChartTooltip>
          <Bar dataKey={shown} fill={series.color} isAnimationActive={false} />
        </BarChart>
      </Plot>
    </>
  );
}
