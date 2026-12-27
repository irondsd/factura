"use client";

import { Line, type LineProps } from "recharts";
import { activeDot } from "./chart-kit";

/** One series as a line. A `null` is drawn as a gap: joining the points either
 * side of it would draw a month nobody observed. */
export function SeriesLine({
  color,
  ...props
}: Omit<LineProps, "ref" | "stroke"> & { color: string }) {
  return (
    <Line
      type="monotone"
      stroke={color}
      strokeWidth={2}
      dot={false}
      activeDot={activeDot(color)}
      isAnimationActive={false}
      {...props}
    />
  );
}
