"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  EMISIONES,
  FACTOR_MAX,
  type MesEmision,
} from "@/content/energia/emision";
import { niceTicks } from "@/lib/svg-chart";
import { mesLargo, numero } from "./formato";

const letra = {
  fontSize: 11,
  fill: "var(--muted)",
  fontFamily: "var(--font-mono)",
} as const;

export default function HuellaMensualImpl() {
  const { ticks, lo, hi } = niceTicks(0, FACTOR_MAX, 5);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={[...EMISIONES]}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        accessibilityLayer
      >
        <CartesianGrid
          stroke="var(--line)"
          strokeDasharray="2 3"
          vertical={false}
        />
        <XAxis
          dataKey="mes"
          ticks={EMISIONES.map(({ mes }) => mes).filter((mes) =>
            mes.endsWith("-01"),
          )}
          tickFormatter={(mes: string) => mes.slice(0, 4)}
          tick={letra}
          axisLine={{ stroke: "var(--line)" }}
          tickLine={false}
        />
        <YAxis
          width={40}
          domain={[lo, hi]}
          ticks={ticks}
          tick={letra}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => numero(v, "es")}
        />
        <Tooltip
          cursor={{ stroke: "var(--ink)", strokeOpacity: 0.35 }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const fila = active
              ? (payload?.[0]?.payload as MesEmision | undefined)
              : undefined;
            if (!fila) return null;
            return (
              <div className="rounded-md border border-line bg-card px-2.5 py-2 font-prose text-xs text-ink shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
                <p className="m-0 text-muted">{mesLargo(fila.mes, "es")}</p>
                <p className="m-0 mt-1 font-mono font-semibold">
                  {numero(fila.factor, "es", 1)} g/kWh
                </p>
              </div>
            );
          }}
        />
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
