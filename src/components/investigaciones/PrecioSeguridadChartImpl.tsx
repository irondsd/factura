"use client";

import {
  ReferenceArea,
  ReferenceLine,
  Scatter,
  ScatterChart,
  ZAxis,
} from "recharts";
import {
  ACCENT,
  BaseAxis,
  ChartTooltip,
  Grid,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
} from "@/components/figures/chart-kit";
import { bandLabel } from "@/components/figures/chart-marks";
import {
  FitCurve,
  axisTitle,
  tightScale,
} from "@/components/figures/chart-scatter";

// The interactive half of the scatter on
// /investigaciones/barrios-seguros-baratos-caba. The <figure> shell — caption,
// source note, every quoted statistic — stays in the server component that
// renders this.
//
// One chart, three layers, and the order they are drawn in is the argument:
//
//   1. the shaded quadrant — cheaper *and* calmer than the median of the
//      barrios being compared, which is the corner the page is about;
//   2. the fitted line — what the market charges for safety, so a reader can
//      see how much of the pattern is a trend and how much is scatter;
//   3. the barrios themselves, on top, because the whole point of a scatter is
//      that a reader can find their own and disagree.

/** "16,5k" — pesos per m², where the thousands are the only part that reads at
 * axis size. */
const rentAxis = (v: number) =>
  `${(Math.round(v / 100) / 10).toString().replace(".", ",")}k`;
const rateAxis = (v: number) => Math.round(v).toString();

const ars = (v: number) =>
  `$ ${Math.round(v).toLocaleString("es-AR", { maximumFractionDigits: 0 })}`;
const dec1 = (v: number) => v.toFixed(1).replace(".", ",");

export type Point = {
  id: string;
  label: string;
  /** Recorded crimes per 1.000 residents a year — the x axis. */
  crimeRate: number;
  /** Asking rent, pesos per m² a month — the y axis. */
  rentPerMetre: number;
  /** Actual rent minus the fit's prediction, pesos per m². */
  residual: number;
  score: number;
};

function PointTip({ p }: { p: Point }) {
  return (
    <TipCard width={230} title={p.label}>
      <TipRow
        label="Alquiler"
        value={<>{ars(p.rentPerMetre)}/m²</>}
        swatch={false}
        weight="strong"
      />
      <TipRow
        label="Delitos c/1.000 hab."
        value={dec1(p.crimeRate)}
        swatch={false}
        weight="strong"
      />
      <TipRow
        label={
          p.residual < 0
            ? "Más barato de lo esperado"
            : "Más caro de lo esperado"
        }
        value={<>{ars(Math.abs(p.residual))}/m²</>}
        swatch={false}
      />
      <TipRow
        label="Puntaje combinado"
        value={<>{Math.round(p.score)}/100</>}
        swatch={false}
      />
    </TipCard>
  );
}

/** Crime on x, rent on y, one dot per barrio, the median lines and the fit.
 *
 * The fit is evaluated by the server component and passed down as its two
 * endpoints, so the drawn line and the quoted slope cannot drift apart. It is a
 * least-squares fit in levels, so it is straight in these axes and two points
 * are the whole of it. */
export function PrecioSeguridadScatter({
  points,
  line,
  median,
}: {
  points: Point[];
  line: { crimeRate: number; rentPerMetre: number }[];
  median: { crimeRate: number; rentPerMetre: number };
}) {
  const crimes = points.map((p) => p.crimeRate);
  const rents = points.map((p) => p.rentPerMetre);
  const x = tightScale(crimes, 0.06, 5);
  const y = tightScale(rents, 0.08, 4);

  return (
    <Plot className="h-[320px] sm:h-[380px]">
      <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <Grid vertical />
        <BaseAxis
          type="number"
          dataKey="crimeRate"
          name="Delitos cada 1.000 habitantes"
          domain={[x.lo, x.hi]}
          ticks={x.ticks}
          tickFormatter={rateAxis}
          label={axisTitle("Delitos registrados cada 1.000 hab. por año")}
          height={44}
        />
        <ValueAxis
          type="number"
          dataKey="rentPerMetre"
          name="Alquiler"
          width={52}
          scale={y}
          tickFormatter={rentAxis}
        />
        <ZAxis range={[42, 42]} />

        {/* The corner the page is named after: below both medians. Drawn
              first so everything else sits on top of it. */}
        <ReferenceArea
          x1={x.lo}
          x2={median.crimeRate}
          y1={y.lo}
          y2={median.rentPerMetre}
          fill="var(--accent)"
          fillOpacity={0.07}
          label={bandLabel("Más barato y más tranquilo", "insideBottomLeft")}
        />
        {/* Drawn in the muted ink rather than the grid's own colour, and a
              step heavier. The grid is already dashed, so a median line at
              `var(--line)` reads as one more gridline — and the caption calls
              these "las líneas punteadas", which has to point at something a
              reader can pick out. */}
        <ReferenceLine
          x={median.crimeRate}
          stroke="var(--muted)"
          strokeOpacity={0.6}
          strokeWidth={1.25}
          strokeDasharray="5 4"
        />
        <ReferenceLine
          y={median.rentPerMetre}
          stroke="var(--muted)"
          strokeOpacity={0.6}
          strokeWidth={1.25}
          strokeDasharray="5 4"
        />

        <ChartTooltip<Point>>{(p) => <PointTip p={p} />}</ChartTooltip>

        {/* The fit under the barrios, so a dot is never hidden by it. */}
        <FitCurve points={line} />
        <Scatter data={points} fill={ACCENT} isAnimationActive={false} />
      </ScatterChart>
    </Plot>
  );
}
