"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  LineChart,
  ReferenceLine,
} from "recharts";
import {
  ACCENT,
  AXIS,
  BaseAxis,
  ChartHead,
  ChartTooltip,
  Fade,
  Grid,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
  YearAxis,
  activeDot,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import { SegmentedControl } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";

// The interactive halves of the figures on
// /estadisticas/escrituras-provincia-buenos-aires. The `<figure>` shells —
// captions, source notes, and every formatted number — stay in the server
// components that render these: these take rows that are already shaped and
// already formatted, so an axis can never round a figure differently from the
// prose beside it.
//
//   HistoriaChart   the monthly deed series, with a switch between the
//                   twelve-month rolling total and the raw monthly count.
//   AnualChart      the same series as one bar per calendar year.
//   HipotecasChart  hipotecas per 100 compraventas and monthly counts.
//   EstacionalidadChart  the average calendar shape of a year.
//   MontoChart      the average declared value of a deed, in dollars.
//
// The default history view uses twelve-month sums to reduce the effect of the
// calendar; readers can switch to monthly values and inspect the seasonal
// figure separately.

/** For the second series in a two-series figure, and for the bars a chart
 * needs to hold back — a partial year, a month that is still moving. */
const MUTED_BAR = "var(--choro-3)";
const DEEP = "var(--choro-6)";

/** Thousands separators on an axis, abbreviated past ten thousand: the rolling
 * view runs to 148.641 and the raw labels would be wider than the plot. */
const axisCount = (v: number) =>
  v >= 10_000
    ? `${(v / 1000).toLocaleString("es-AR", { maximumFractionDigits: 0 })} mil`
    : v.toLocaleString("es-AR");

// ── 1. The spine ──────────────────────────────────────────────────────────

/** One month. `rolling` is `null` for the first eleven, which have no twelve
 * months behind them. The labels are what the tooltip prints. */
export type HistoriaRow = {
  period: string;
  title: string;
  mensual: number;
  mensualLabel: string;
  rolling: number | null;
  rollingLabel: string | null;
  /** The source's own footnote, or the provisional mark, spelled out. */
  note: string | null;
};

type View = "rolling" | "mensual";

const VIEWS: { value: View; label: string }[] = [
  { value: "rolling", label: "12 meses" },
  { value: "mensual", label: "Mensual" },
];

function HistoriaTip({ row }: { row: HistoriaRow }) {
  return (
    <TipCard title={row.title} note={row.note} width={220}>
      <TipRow
        label="En el mes"
        value={row.mensualLabel}
        color={ACCENT}
        weight="strong"
      />
      {row.rollingLabel && (
        <TipRow label="Últimos 12 meses" value={row.rollingLabel} />
      )}
    </TipCard>
  );
}

export function HistoriaChart({
  title,
  statRolling,
  statMensual,
  rows,
}: {
  title: string;
  statRolling: React.ReactNode;
  statMensual: React.ReactNode;
  rows: HistoriaRow[];
}) {
  // The rolling total first. The monthly series is the raw data and it is one
  // click away, but as a *curve* its dominant feature is December — the reader
  // who wants to know whether the market is moving is asked to subtract a
  // sawtooth by eye, and nobody can.
  const [view, setView] = useState<View>("rolling");

  const shown = useMemo(
    () => (view === "rolling" ? rows.filter((r) => r.rolling !== null) : rows),
    [view, rows],
  );
  const values = shown.map((r) =>
    view === "rolling" ? (r.rolling as number) : r.mensual,
  );
  const scale = niceTicks(0, Math.max(...values), 5);

  return (
    <>
      <ChartHead
        title={title}
        stat={view === "rolling" ? statRolling : statMensual}
      >
        <SegmentedControl
          label="Vista"
          options={VIEWS}
          value={view}
          onChange={setView}
        />
      </ChartHead>

      <Plot className="h-[300px] sm:h-[370px]">
        <AreaChart data={shown} margin={PLOT_MARGIN}>
          <Fade id="escrituras-fill" color={ACCENT} from={0.22} />
          <Grid />
          <YearAxis rows={shown} minTickGap={24} />
          <ValueAxis
            // Wide enough for "150 mil" on one line: at 54 the label wraps
            // and the tick reads as two stacked words.
            width={64}
            scale={scale}
            tickFormatter={axisCount}
          />
          <ChartTooltip<HistoriaRow>>
            {(row) => <HistoriaTip row={row} />}
          </ChartTooltip>
          <Area
            type="monotone"
            dataKey={view}
            stroke={ACCENT}
            strokeWidth={2}
            fill="url(#escrituras-fill)"
            dot={false}
            activeDot={activeDot(ACCENT)}
            isAnimationActive={false}
          />
        </AreaChart>
      </Plot>
    </>
  );
}

// ── 2. Year by year ───────────────────────────────────────────────────────

export type AnualRow = {
  year: number;
  compraventas: number;
  hipotecas: number;
  compraventasLabel: string;
  hipotecasLabel: string;
  shareLabel: string;
  /** False for the year still running, which is drawn held back and is not
   * part of any "highest year" claim the page makes. */
  complete: boolean;
  note: string | null;
};

function AnualTip({ row }: { row: AnualRow }) {
  return (
    <TipCard title={String(row.year)} note={row.note} width={240}>
      <TipRow
        label="Compraventas"
        value={row.compraventasLabel}
        color={row.complete ? ACCENT : MUTED_BAR}
        weight="strong"
      />
      <TipRow label="Hipotecas" value={row.hipotecasLabel} />
      <TipRow label="Hipotecas por 100 compraventas" value={row.shareLabel} />
    </TipCard>
  );
}

export function AnualChart({
  title,
  stat,
  rows,
  /** The average of the complete years, drawn as the line the bars are read
   * against. */
  average,
}: {
  title: string;
  stat: React.ReactNode;
  rows: AnualRow[];
  average: number;
}) {
  const scale = niceTicks(0, Math.max(...rows.map((r) => r.compraventas)), 5);

  return (
    <>
      <ChartHead title={title} stat={stat} />

      <Plot className="h-[280px] sm:h-[330px]">
        <BarChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis
            dataKey="year"
            interval="preserveStartEnd"
            minTickGap={14}
          />
          <ValueAxis
            // Wide enough for "150 mil" on one line: at 54 the label wraps
            // and the tick reads as two stacked words.
            width={64}
            scale={scale}
            tickFormatter={axisCount}
          />
          <ReferenceLine y={average} stroke={AXIS} strokeWidth={1.5} />
          <ChartTooltip<AnualRow> cursor="bar">
            {(row) => <AnualTip row={row} />}
          </ChartTooltip>
          <Bar dataKey="compraventas" isAnimationActive={false}>
            {rows.map((r) => (
              <Cell
                key={r.year}
                fill={r.complete ? ACCENT : MUTED_BAR}
                fillOpacity={r.complete ? 1 : 0.55}
              />
            ))}
          </Bar>
        </BarChart>
      </Plot>
    </>
  );
}

// ── 3. How much of the market runs on credit ──────────────────────────────

export type HipotecaRow = {
  period: string;
  title: string;
  /** Twelve-month hipotecas per 100 twelve-month compraventas. */
  share: number | null;
  shareLabel: string | null;
  hipotecas: number;
  hipotecasLabel: string;
  note: string | null;
};

type HipView = "share" | "hipotecas";

const HIP_VIEWS: { value: HipView; label: string }[] = [
  { value: "share", label: "Hipotecas/100 compraventas" },
  { value: "hipotecas", label: "Hipotecas por mes" },
];

function HipotecaTip({ row }: { row: HipotecaRow }) {
  return (
    <TipCard title={row.title} note={row.note} width={250}>
      {row.shareLabel && (
        <TipRow
          label="Hipotecas por cada 100 compraventas, últimos 12 meses"
          value={row.shareLabel}
          color={DEEP}
          weight="strong"
        />
      )}
      <TipRow label="Hipotecas en el mes" value={row.hipotecasLabel} />
    </TipCard>
  );
}

export function HipotecasChart({
  title,
  statShare,
  statCount,
  rows,
}: {
  title: string;
  statShare: React.ReactNode;
  statCount: React.ReactNode;
  rows: HipotecaRow[];
}) {
  const [view, setView] = useState<HipView>("share");
  const shown = useMemo(
    () => (view === "share" ? rows.filter((r) => r.share !== null) : rows),
    [view, rows],
  );
  const scale = niceTicks(
    0,
    Math.max(
      ...shown.map((r) =>
        view === "share" ? (r.share as number) : r.hipotecas,
      ),
    ),
    5,
  );

  return (
    <>
      <ChartHead title={title} stat={view === "share" ? statShare : statCount}>
        <SegmentedControl
          label="Vista"
          options={HIP_VIEWS}
          value={view}
          onChange={setView}
        />
      </ChartHead>

      <Plot className="h-[280px] sm:h-[330px]">
        <LineChart data={shown} margin={PLOT_MARGIN}>
          <Grid />
          <YearAxis rows={shown} minTickGap={24} />
          <ValueAxis
            width={view === "share" ? 44 : 64}
            scale={scale}
            tickFormatter={(v: number) =>
              view === "share" ? `${v}` : axisCount(v)
            }
          />
          <ChartTooltip<HipotecaRow>>
            {(row) => <HipotecaTip row={row} />}
          </ChartTooltip>
          <SeriesLine dataKey={view} color={DEEP} />
        </LineChart>
      </Plot>
    </>
  );
}

// ── 4. The calendar shape of a year ───────────────────────────────────────

export type SeasonRow = {
  month: string;
  /** Short form for the axis: twelve full month names do not fit. */
  short: string;
  /** Average share of the year, as a percentage. */
  share: number;
  shareLabel: string;
  /** How the month compares with an even twelfth, spelled out. */
  vsFlat: string;
};

function SeasonTip({ row }: { row: SeasonRow }) {
  return (
    <TipCard title={row.month} width={210}>
      <TipRow
        label="Del año"
        value={row.shareLabel}
        color={ACCENT}
        weight="strong"
      />
      <TipRow label="Contra un mes parejo" value={row.vsFlat} />
    </TipCard>
  );
}

export function EstacionalidadChart({
  title,
  stat,
  rows,
  /** The share a month would carry if the year were flat, as a percentage.
   * Everything the bars mean is read against this line. */
  flat,
}: {
  title: string;
  stat: React.ReactNode;
  rows: SeasonRow[];
  flat: number;
}) {
  const scale = niceTicks(0, Math.max(...rows.map((r) => r.share)), 5);

  return (
    <>
      <ChartHead title={title} stat={stat} />

      <Plot className="h-[250px] sm:h-[290px]">
        <BarChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <BaseAxis dataKey="short" interval={0} />
          <ValueAxis
            width={40}
            scale={scale}
            tickFormatter={(v: number) => `${v} %`}
          />
          <ReferenceLine y={flat} stroke={AXIS} strokeWidth={1.5} />
          <ChartTooltip<SeasonRow> cursor="bar">
            {(row) => <SeasonTip row={row} />}
          </ChartTooltip>
          <Bar dataKey="share" isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.short} fill={r.share >= flat ? ACCENT : MUTED_BAR} />
            ))}
          </Bar>
        </BarChart>
      </Plot>
    </>
  );
}

// ── 5. What one deed is worth ─────────────────────────────────────────────

export type MontoRow = {
  period: string;
  title: string;
  usd: number | null;
  usdLabel: string | null;
  ars: number;
  arsLabel: string;
  note: string | null;
};

type Currency = "usd" | "ars";

const CURRENCIES: { value: Currency; label: string }[] = [
  { value: "usd", label: "US$" },
  { value: "ars", label: "$" },
];

function MontoTip({ row }: { row: MontoRow }) {
  return (
    <TipCard title={row.title} note={row.note} width={240}>
      {row.usdLabel && (
        <TipRow
          label="Promedio en dólares"
          value={row.usdLabel}
          color={ACCENT}
          weight="strong"
        />
      )}
      <TipRow label="Promedio en pesos" value={row.arsLabel} />
    </TipCard>
  );
}

export function MontoChart({
  title,
  statUsd,
  statArs,
  rows,
}: {
  title: string;
  statUsd: React.ReactNode;
  statArs: React.ReactNode;
  rows: MontoRow[];
}) {
  // Dollars first, and it is not a preference: the peso series spans twenty-one
  // years of Argentine inflation, so as a curve it says only that Argentina has
  // inflation. The question this figure is asked — is a property changing hands
  // for more or less than it used to? — is one only the dollar view answers.
  const [currency, setCurrency] = useState<Currency>("usd");
  const shown = useMemo(
    () => (currency === "usd" ? rows.filter((r) => r.usd !== null) : rows),
    [currency, rows],
  );
  const scale = niceTicks(
    0,
    Math.max(
      ...shown.map((r) => (currency === "usd" ? (r.usd as number) : r.ars)),
    ),
    5,
  );

  return (
    <>
      <ChartHead title={title} stat={currency === "usd" ? statUsd : statArs}>
        <SegmentedControl
          label="Moneda"
          options={CURRENCIES}
          value={currency}
          onChange={setCurrency}
        />
      </ChartHead>

      <Plot className="h-[280px] sm:h-[330px]">
        <LineChart data={shown} margin={PLOT_MARGIN}>
          <Grid />
          <YearAxis rows={shown} minTickGap={24} />
          <ValueAxis
            width={currency === "ars" ? 62 : 64}
            scale={scale}
            tickFormatter={(v: number) =>
              currency === "ars"
                ? `${(v / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 0 })} M`
                : axisCount(v)
            }
          />
          <ChartTooltip<MontoRow>>
            {(row) => <MontoTip row={row} />}
          </ChartTooltip>
          <SeriesLine dataKey={currency} color={ACCENT} />
        </LineChart>
      </Plot>
    </>
  );
}
