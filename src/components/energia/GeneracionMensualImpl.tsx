"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GENERACION_FUENTE, MESES } from "@/content/energia/atlas";
import { type Fuente, fuenteColor } from "@/content/energia/fuentes";
import type { Dictionary, Locale } from "@/i18n/config";
import { niceTicks } from "@/lib/svg-chart";
import { mesLargo, numero } from "./formato";

type Fila = { mes: string } & Partial<Record<Fuente, number>>;

const letra = {
  fontSize: 11,
  fill: "var(--muted)",
  fontFamily: "var(--font-mono)",
} as const;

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
  const { ticks, lo, hi } = niceTicks(0, Math.max(...filas.map(sumar)), 5);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={filas}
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
          ticks={MESES.filter((mes) => mes.endsWith("-01"))}
          tickFormatter={(mes: string) => mes.slice(0, 4)}
          tick={letra}
          axisLine={{ stroke: "var(--line)" }}
          tickLine={false}
        />
        <YAxis
          width={54}
          domain={[lo, hi]}
          ticks={ticks}
          tick={letra}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => numero(v, locale)}
        />
        <Tooltip
          cursor={{ stroke: "var(--ink)", strokeOpacity: 0.35 }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const fila = active
              ? (payload?.[0]?.payload as Fila | undefined)
              : undefined;
            if (!fila) return null;
            return (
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
            );
          }}
        />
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
