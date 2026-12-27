"use client";

import { Area, AreaChart, ResponsiveContainer } from "recharts";
import {
  BaseAxis,
  ChartTooltip,
  Grid,
  PLOT_MARGIN,
  ValueAxis,
  yearOf,
} from "@/components/figures/chart-kit";
import {
  EMISIONES,
  FACTOR_MAX,
  type MesEmision,
} from "@/content/energia/emision";
import { niceTicks } from "@/lib/svg-chart";
import { mesLargo, numero } from "./formato";

export default function HuellaMensualImpl() {
  const scale = niceTicks(0, FACTOR_MAX, 5);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={[...EMISIONES]} margin={PLOT_MARGIN}>
        <Grid />
        <BaseAxis
          dataKey="mes"
          ticks={EMISIONES.map(({ mes }) => mes).filter((mes) =>
            mes.endsWith("-01"),
          )}
          tickFormatter={yearOf}
        />
        <ValueAxis
          width={40}
          scale={scale}
          tickFormatter={(v: number) => numero(v, "es")}
        />
        <ChartTooltip<MesEmision>
          cursor={{ stroke: "var(--ink)", strokeOpacity: 0.35 }}
        >
          {(fila) => (
            <div className="rounded-md border border-line bg-card px-2.5 py-2 font-prose text-xs text-ink shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
              <p className="m-0 text-muted">{mesLargo(fila.mes, "es")}</p>
              <p className="m-0 mt-1 font-mono font-semibold">
                {numero(fila.factor, "es", 1)} g/kWh
              </p>
            </div>
          )}
        </ChartTooltip>
        <Area
          type="linear"
          dataKey="factor"
          stroke="var(--accent)"
          strokeWidth={2}
          fill="var(--accent)"
          fillOpacity={0.1}
          activeDot={{ r: 4, fill: "var(--accent)", stroke: "var(--card)" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
