"use client";

import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import {
  BaseAxis,
  ChartTooltip,
  Grid,
  PLOT_MARGIN,
  ValueAxis,
  yearOf,
} from "@/components/figures/chart-kit";
import { GENERACION_FUENTE, MESES } from "@/content/energia/atlas";
import { type Fuente, fuenteColor } from "@/content/energia/fuentes";
import type { Dictionary, Locale } from "@/i18n/config";
import { niceTicks } from "@/lib/svg-chart";
import { mesLargo, numero } from "./formato";

type Fila = { mes: string } & Partial<Record<Fuente, number>>;

export default function GeneracionMensualImpl({
  activas,
  fuentes,
  total,
  locale,
}: {
  activas: readonly Fuente[];
  fuentes: Dictionary["atlas"]["fuentes"];
  total: string;
  locale: Locale;
}) {
  const filas = useMemo<Fila[]>(
    () =>
      MESES.map((mes, i) => ({
        mes,
        ...Object.fromEntries(
          activas.map((f) => [f, GENERACION_FUENTE[f][i] / 1000]),
        ),
      })),
    [activas],
  );
  const sumar = (fila: Fila) => activas.reduce((s, f) => s + (fila[f] ?? 0), 0);
  const scale = niceTicks(0, Math.max(...filas.map(sumar)), 5);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={filas} margin={PLOT_MARGIN}>
        <Grid />
        <BaseAxis
          dataKey="mes"
          ticks={MESES.filter((mes) => mes.endsWith("-01"))}
          tickFormatter={yearOf}
        />
        <ValueAxis
          width={54}
          scale={scale}
          tickFormatter={(v: number) => numero(v, locale)}
        />
        <ChartTooltip<Fila>
          cursor={{ stroke: "var(--ink)", strokeOpacity: 0.35 }}
        >
          {(fila) => (
            <div className="min-w-[190px] rounded-md border border-line bg-card px-2.5 py-2 font-prose text-xs text-ink shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
              <p className="m-0 mb-1.5 text-muted">
                {mesLargo(fila.mes, locale)}
              </p>
              {/* Top of the stack first, so the list reads like the chart. */}
              {[...activas].reverse().map((f) => (
                <p key={f} className="m-0 mt-1 flex items-center gap-2">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: fuenteColor(f) }}
                  />
                  <span className="flex-1 text-muted">{fuentes[f]}</span>
                  <span className="font-mono">
                    {numero(fila[f] ?? 0, locale)}
                  </span>
                </p>
              ))}
              {activas.length > 1 && (
                <p className="m-0 mt-1.5 flex justify-between border-t border-line pt-1.5">
                  <span className="text-muted">{total}</span>
                  <span className="font-mono font-semibold">
                    {numero(sumar(fila), locale)}
                  </span>
                </p>
              )}
            </div>
          )}
        </ChartTooltip>
        {activas.map((f) => (
          <Area
            key={f}
            type="linear"
            dataKey={f}
            stackId="generacion"
            stroke="var(--card)"
            strokeWidth={1.25}
            fill={fuenteColor(f)}
            fillOpacity={0.92}
            activeDot={{ r: 3, fill: fuenteColor(f), stroke: "var(--card)" }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
