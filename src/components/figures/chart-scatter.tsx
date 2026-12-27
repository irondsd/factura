"use client";

import { Scatter } from "recharts";
import { niceTicks } from "@/lib/svg-chart";
import { MUTED, type Scale, plotLabel } from "./chart-kit";

// What only a scatter needs.

/** A scale that fits the data rather than the round numbers around it.
 *
 * `niceTicks` widens its range to the next round step at both ends, which is
 * right for a series read against zero. It is wrong for a scatter, where
 * neither axis starts at zero and the extra step at each end is a third of the
 * plot spent on empty space. So: keep its gridlines, clip the range to the data
 * plus a margin (`pad`, a fraction of the span), and drop the ticks that fall
 * outside rather than pin them to the edge. */
export function tightScale(values: number[], pad: number, target = 4): Scale {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const lo = min - (max - min) * pad;
  const hi = max + (max - min) * pad;
  return {
    lo,
    hi,
    ticks: niceTicks(lo, hi, target).ticks.filter((t) => t >= lo && t <= hi),
  };
}

/** A title for a scatter's bottom axis, which needs `height={44}` to fit it. */
export const axisTitle = (value: string) => ({
  value,
  position: "insideBottom" as const,
  offset: -4,
  ...plotLabel,
});

/** A fitted curve under a scatter's points. The server evaluates the fit, so
 * the drawn curve and the slope the page quotes cannot drift apart. */
export function FitCurve({ points }: { points: readonly object[] }) {
  return (
    <Scatter
      data={points}
      line={{ stroke: MUTED, strokeWidth: 1.5 }}
      shape={() => <g />}
      legendType="none"
      isAnimationActive={false}
    />
  );
}
