"use client";

import { useMemo, useState } from "react";
import { LineChart, ReferenceLine } from "recharts";
import {
  ACCENT,
  AXIS,
  ChartHead,
  ChartTooltip,
  Grid,
  LineKey,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
  YearAxis,
  activeDot,
  pct1,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import { SegmentedControl } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";

// The interactive halves of the two time-series figures on
// /estadisticas/precio-m2-construccion-caba. The `<figure>` shells — captions and
// source notes — stay in the server components that render these, and so does
// every formatted number: these take rows that are already shaped and already
// formatted, so an axis can never round a figure differently from the prose
// beside it.
//
// The page shows the official peso series and a quarterly-average-dollar
// conversion, plus the ICC chapters relative to its general index. Neither the
// currency conversion nor the chapter ratios are a project budget or a
// construction-cost price adjustment.
//
//   CostoChart      keeps the published peso value and a dollar conversion
//                   available with the same monthly observations.
//   CapitulosChart  divides each chapter index by the general index to show
//                   their relative accumulated changes since the shared base.

// ── 1. What a square metre has cost ────────────────────────────────────────

/** One month. `ars` and `usd` are plotted; the strings beside them are what the
 * tooltip prints. `usd` is `null` for the months before the FX series starts. */
export type CostoRow = {
  period: string;
  title: string;
  ars: number;
  arsLabel: string;
  usd: number | null;
  usdLabel: string | null;
  provisional: boolean;
};

type Currency = "usd" | "ars";

const CURRENCIES: { value: Currency; label: string }[] = [
  { value: "usd", label: "US$" },
  { value: "ars", label: "$" },
];

function CostoTip({ row }: { row: CostoRow }) {
  return (
    <TipCard
      width={210}
      title={
        <>
          {row.title}
          {row.provisional && " · provisorio"}
        </>
      }
    >
      <TipRow
        label="Pesos por m²"
        value={row.arsLabel}
        color={ACCENT}
        weight="strong"
      />
      {row.usdLabel && <TipRow label="Dólares por m²" value={row.usdLabel} />}
    </TipCard>
  );
}

export function CostoChart({
  title,
  statUsd,
  statArs,
  rows,
}: {
  title: string;
  /** The figures as text, one line per currency, so the page carries them in
   * its HTML before recharts has measured anything — and so the line under the
   * heading can never describe the other view. */
  statUsd: React.ReactNode;
  statArs: React.ReactNode;
  rows: CostoRow[];
}) {
  // Dollars first as a second currency view. The peso figures remain selectable
  // and neither series is adjusted by a consumer-price index.
  const [currency, setCurrency] = useState<Currency>("usd");

  // The dollar series starts later than the peso one (the FX series begins in
  // 2017), so the dollar view is cut to the months it can actually draw rather
  // than opening on two years of blank axis.
  const shown = useMemo(
    () => (currency === "usd" ? rows.filter((r) => r.usd !== null) : rows),
    [currency, rows],
  );

  const values = shown.map((r) =>
    currency === "usd" ? (r.usd as number) : r.ars,
  );
  // Six intervals rather than the default four for a more readable dollar axis.
  const scale = niceTicks(0, Math.max(...values), 6);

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

      <Plot className="h-[300px] sm:h-[360px]">
        <LineChart data={shown} margin={PLOT_MARGIN}>
          <Grid />
          <YearAxis rows={shown} minTickGap={26} />
          <ValueAxis
            width={currency === "ars" ? 68 : 52}
            scale={scale}
            tickFormatter={(v: number) =>
              v >= 1_000_000
                ? `${(v / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M`
                : v.toLocaleString("es-AR")
            }
          />
          <ChartTooltip<CostoRow>>
            {(row) => <CostoTip row={row} />}
          </ChartTooltip>
          <SeriesLine dataKey={currency} color={ACCENT} />
        </LineChart>
      </Plot>
    </>
  );
}

// ── 2. Chapter indices relative to the general index ──────────────────────

/** One month, with each chapter expressed as a percentage of the general index.
 * Because the series share a base, 100 means equal accumulated change since
 * that base; above or below 100 means the chapter's accumulated change was
 * larger or smaller. */
export type CapituloRow = {
  period: string;
  title: string;
  materiales: number;
  manoObra: number;
  gastosGenerales: number;
};

/** Drawn in this order, and coloured from the choropleth ramp so the three lines
 * belong to the same visual system as the map further down the page. */
const SERIES = [
  { key: "materiales", label: "Materiales", color: "var(--choro-6)" },
  { key: "manoObra", label: "Mano de obra", color: ACCENT },
  {
    key: "gastosGenerales",
    label: "Gastos generales",
    color: "var(--choro-3)",
  },
] as const;

function CapitulosTip({ row }: { row: CapituloRow }) {
  return (
    <TipCard width={230} title={row.title}>
      {SERIES.map((s) => (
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

export function CapitulosChart({
  title,
  stat,
  rows,
}: {
  title: string;
  stat: React.ReactNode;
  rows: CapituloRow[];
}) {
  const all = rows.flatMap((r) => [
    r.materiales,
    r.manoObra,
    r.gastosGenerales,
  ]);
  // Pad the range and force it to contain 100, the reference ratio. Six
  // intervals keep the relative movements readable.
  const scale = niceTicks(
    Math.min(95, Math.floor(Math.min(...all) - 2)),
    Math.max(105, Math.ceil(Math.max(...all) + 2)),
    6,
  );

  return (
    <>
      <ChartHead title={title} stat={stat} />

      <LineKey of={SERIES} />

      <Plot className="h-[280px] sm:h-[330px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          <YearAxis rows={rows} minTickGap={26} />
          <ValueAxis
            width={46}
            scale={scale}
            tickFormatter={(v: number) => `${v} %`}
          />
          {/* At 100 the chapter and general index have the same accumulated
                change since their shared base. */}
          <ReferenceLine y={100} stroke={AXIS} strokeWidth={1.5} />
          <ChartTooltip<CapituloRow>>
            {(row) => <CapitulosTip row={row} />}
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
