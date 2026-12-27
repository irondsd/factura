"use client";

import { ReferenceArea, ReferenceLine } from "recharts";
import { AXIS, MUTED, plotLabel } from "./chart-kit";

// What is written on the plot behind the series: a date, a stretch of months.

/** A dated fact drawn behind the series. A fact with a date, never a cause: the
 * page argues about cause in prose, where the argument can be qualified. */
export type Marker = { at: string; label: string };

export function Markers({ of }: { of: readonly Marker[] }) {
  return of.map((m) => (
    <ReferenceLine
      key={m.at}
      x={m.at}
      stroke={AXIS}
      strokeWidth={1}
      label={{ value: m.label, position: "insideTopLeft", ...plotLabel }}
    />
  ));
}

/** A stretch of the series on a different footing from the rest, shaded so the
 * reader sees it while looking at those months.
 *
 * `from` and `to` are **the axis's own values**. Recharts matches them against
 * the categories, and one that is not there collapses the band to the left edge
 * instead of failing. */
export type Band = { from: string; to: string; label: string };

export function ShadedBand({ from, to, label }: Band) {
  return (
    <ReferenceArea
      x1={from}
      x2={to}
      fill={MUTED}
      fillOpacity={0.09}
      label={bandLabel(label, "insideTopLeft")}
    />
  );
}

export const bandLabel = (
  value: string,
  position: "insideTopLeft" | "insideBottomLeft",
) => ({ value, position, ...plotLabel });
