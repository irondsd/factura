"use client";

import { type ReactNode, useState } from "react";
import { Area, AreaChart, LineChart, ReferenceLine } from "recharts";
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
  yearOf,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import { SegmentedControl } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";

// The interactive halves of the figures on /estadisticas/aumento-absa-2026.
// The `<figure>` shells — captions, source notes and every formatted number —
// stay in the server components that render these. These take rows that are
// already shaped and already formatted, so an axis can never round a figure
// differently from the prose beside it.
//
//   TarifaChart      the staircase: what a cubic metre costs, month by month.
//   BrechaChart      the same series against general prices, two ways.
//
// ── Why both charts are step-shaped ──────────────────────────────────────
// A tariff is not a measurement that drifts; it is a value that holds flat for
// months and then jumps on the day a decree says so. Drawing it with recharts'
// default `monotone` interpolation would put a gentle slope between December
// and February and invite a reader to believe a bill rose gradually across
// January. It did not: it was one number, then another. Every series here that
// carries a tariff uses `type="stepAfter"`, and the IPC line — which really is
// a monthly measurement — uses `monotone`, so the two are visibly different
// kinds of thing before anybody reads the legend.

const IPC_LINE = "var(--choro-3)";
const DEEP = "var(--choro-6)";

/** Januaries and Julys: a tick every six
 * months lands on round dates without crowding the axis on a phone. */
const xTicksOf = (rows: { period: string }[]) =>
  rows
    .filter((r) => r.period.endsWith("01") || r.period.endsWith("07"))
    .map((r) => r.period);

/** A ring rather than a dot: on a staircase the point is the step's edge. */
const hollowDot = (color: string) => ({
  r: 3,
  fill: "var(--card)",
  stroke: color,
  strokeWidth: 1.5,
});

/** A tooltip's small print, wrapped: a decree's name is a line and a half. */
const Note = ({ children }: { children: ReactNode }) => (
  <span className="block max-w-[15rem]">{children}</span>
);

// ── 1. What a cubic metre costs ───────────────────────────────────────────

export type TarifaRow = {
  period: string;
  title: string;
  vm: number;
  vmLabel: string;
  /** Set only on the months a decree took effect. */
  norm: string | null;
  /** Change against the previous step, pre-formatted. Null on the first. */
  changeLabel: string | null;
};

function TarifaTip({ row }: { row: TarifaRow }) {
  return (
    <TipCard title={row.title} note={row.norm && <Note>{row.norm}</Note>}>
      <TipRow
        label="Valor del m³"
        value={row.vmLabel}
        color={ACCENT}
        weight="strong"
      />
      {row.changeLabel && (
        <TipRow
          label="Contra el valor anterior"
          value={row.changeLabel}
          swatch={false}
          weight="medium"
        />
      )}
    </TipCard>
  );
}

export function TarifaChart({
  title,
  stat,
  rows,
}: {
  title: string;
  stat: React.ReactNode;
  rows: TarifaRow[];
}) {
  const scale = niceTicks(0, Math.max(...rows.map((r) => r.vm)), 5);

  return (
    <>
      <ChartHead title={title} stat={stat} />

      <Plot className="h-[260px] sm:h-[310px]">
        <AreaChart data={rows} margin={PLOT_MARGIN}>
          <Fade id="absa-vm" color={ACCENT} from={0.28} />
          <Grid />
          <BaseAxis
            dataKey="period"
            ticks={xTicksOf(rows)}
            tickFormatter={yearOf}
          />
          <ValueAxis
            width={64}
            scale={scale}
            tickFormatter={(v: number) => `$${v.toLocaleString("es-AR")}`}
          />
          <ChartTooltip<TarifaRow>>
            {(row) => <TarifaTip row={row} />}
          </ChartTooltip>
          <Area
            type="stepAfter"
            dataKey="vm"
            stroke={ACCENT}
            strokeWidth={2}
            fill="url(#absa-vm)"
            isAnimationActive={false}
            dot={false}
            activeDot={hollowDot(ACCENT)}
          />
        </AreaChart>
      </Plot>
    </>
  );
}

// ── 2. The same series against general prices ─────────────────────────────

export type BrechaRow = {
  period: string;
  title: string;
  /** Both indexed to the first month = 100. */
  tarifa: number;
  ipc: number | null;
  /** Tariff over IPC, in percentage points away from parity. */
  brecha: number | null;
  tarifaLabel: string;
  ipcLabel: string | null;
  brechaLabel: string | null;
};

type View = "indices" | "brecha";

const VIEWS: { value: View; label: string }[] = [
  { value: "brecha", label: "Contra la inflación" },
  { value: "indices", label: "Las dos series" },
];

function BrechaTip({ row, view }: { row: BrechaRow; view: View }) {
  return (
    <TipCard
      title={row.title}
      note={
        row.ipcLabel === null && (
          <Note>El IPC de este mes todavía no se publicó.</Note>
        )
      }
    >
      {view === "indices" ? (
        <>
          <TipRow
            label="Tarifa de ABSA"
            value={row.tarifaLabel}
            color={ACCENT}
            weight="medium"
          />
          {row.ipcLabel && (
            <TipRow
              label="Precios en general"
              value={row.ipcLabel}
              color={IPC_LINE}
              weight="medium"
            />
          )}
        </>
      ) : null}
      {row.brechaLabel && (
        <div
          className={
            view === "indices" ? "mt-2 pt-1.5 border-t border-line" : ""
          }
        >
          <TipRow
            label={
              (row.brecha ?? 0) >= 0
                ? "Por encima de la inflación"
                : "Por detrás de la inflación"
            }
            value={row.brechaLabel}
            swatch={false}
            weight="strong"
          />
        </div>
      )}
    </TipCard>
  );
}

export function BrechaChart({
  title,
  stat,
  rows,
}: {
  title: string;
  stat: React.ReactNode;
  rows: BrechaRow[];
}) {
  const [view, setView] = useState<View>("brecha");

  const indexMax = Math.max(...rows.map((r) => Math.max(r.tarifa, r.ipc ?? 0)));
  const indexScale = niceTicks(100, indexMax, 4);

  const gaps = rows.map((r) => r.brecha).filter((v): v is number => v !== null);
  const gapScale = niceTicks(Math.min(...gaps), Math.max(...gaps), 4);

  return (
    <>
      <ChartHead title={title} stat={stat}>
        <SegmentedControl
          options={VIEWS}
          value={view}
          onChange={setView}
          dividers
          label="Cómo ver la serie"
        />
      </ChartHead>

      <Plot className="h-[260px] sm:h-[310px]">
        {view === "indices" ? (
          <LineChart data={rows} margin={PLOT_MARGIN}>
            <Grid />
            <BaseAxis
              dataKey="period"
              ticks={xTicksOf(rows)}
              tickFormatter={yearOf}
            />
            <ValueAxis width={52} scale={indexScale} />
            <ChartTooltip<BrechaRow>>
              {(row) => <BrechaTip row={row} view={view} />}
            </ChartTooltip>
            {/* Both series start here; the line makes the base visible rather
                  than implied by the axis. */}
            <ReferenceLine y={100} stroke={AXIS} strokeWidth={1.5} />
            <SeriesLine dataKey="ipc" color={IPC_LINE} activeDot />
            <SeriesLine
              type="stepAfter"
              dataKey="tarifa"
              color={ACCENT}
              activeDot
            />
          </LineChart>
        ) : (
          <AreaChart data={rows} margin={PLOT_MARGIN}>
            <Fade id="absa-gap" color={DEEP} from={0.3} />
            <Grid />
            <BaseAxis
              dataKey="period"
              ticks={xTicksOf(rows)}
              tickFormatter={yearOf}
            />
            <ValueAxis
              width={52}
              scale={gapScale}
              tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v} %`}
            />
            <ChartTooltip<BrechaRow>>
              {(row) => <BrechaTip row={row} view={view} />}
            </ChartTooltip>
            {/* Parity. Above it the tariff has outrun general prices since
                  December 2024; below it, it has fallen behind them. */}
            <ReferenceLine y={0} stroke="var(--muted)" strokeWidth={1.5} />
            <Area
              type="stepAfter"
              dataKey="brecha"
              stroke={DEEP}
              strokeWidth={2}
              fill="url(#absa-gap)"
              connectNulls={false}
              isAnimationActive={false}
              dot={false}
              activeDot={hollowDot(DEEP)}
            />
          </AreaChart>
        )}
      </Plot>
    </>
  );
}
