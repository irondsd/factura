"use client";

import { useState } from "react";
import { LineChart, ReferenceLine } from "recharts";
import {
  ACCENT,
  BaseAxis,
  ChartHead,
  ChartTooltip,
  Grid,
  LineKey,
  MUTED,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { Select } from "@/components/ui";
import {
  type ConsumoProvincia,
  type Indice,
  MESES_ANIO,
} from "@/content/energia/consumo-calculo";
import type { ProvinciaId } from "@/content/energia/provincias";
import { niceTicks } from "@/lib/svg-chart";
import { trackConsumo } from "./analytics";
import { pct } from "./formato";

// <ConsumoEstacional />: the year of two provinces, each month against that
// province's own average month. In percentages and never in kWh: what is
// measured is the energy taken from the grid, losses included, and only its
// shape can be read as the consumption of homes.

const SEGUNDA = "#2b6cb0";

type Fila = { mes: string; a: number; b: number };

const signo = (v: number) => {
  const r = Math.round(v);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${pct(Math.abs(r), "es")}`;
};

const desvio = (indice: Indice, i: number) => (indice[i] - 1) * 100;
const pico = (indice: Indice) =>
  MESES_ANIO[indice.indexOf(Math.max(...indice))];

export function EstacionConsumo({
  titulo,
  provincias,
  inicial,
}: {
  titulo: string;
  provincias: readonly ConsumoProvincia[];
  inicial: readonly [ProvinciaId, ProvinciaId];
}) {
  const [par, setPar] = useState(inicial);
  const [a, b] = par.map((id) => provincias.find((p) => p.id === id)!);
  const filas: Fila[] = MESES_ANIO.map((mes, i) => ({
    mes,
    a: desvio(a.indice, i),
    b: desvio(b.indice, i),
  }));
  // One scale for every pair, so that choosing another moves the lines and not
  // the axis.
  const todos = provincias.flatMap((p) => p.indice.map((v) => (v - 1) * 100));
  const columnas: DataColumn<Fila>[] = [
    {
      header: "Mes",
      rowHeader: true,
      cellClassName: "text-left capitalize",
      cell: (f) => f.mes,
    },
    ...(
      [
        [a, "a"],
        [b, "b"],
      ] as const
    ).map(([p, k]) => ({
      header: p.nombre,
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (f: Fila) => signo(f[k]),
    })),
  ];
  const elegir = (i: 0 | 1, etiqueta: string) => (
    <Select
      aria-label={etiqueta}
      value={par[i]}
      onChange={(e) => {
        const id = e.target.value as ProvinciaId;
        setPar(i === 0 ? [id, par[1]] : [par[0], id]);
        trackConsumo("compare", id);
      }}
      className="w-full sm:w-[200px]"
    >
      {provincias.map((p) => (
        // The same province twice is one line over the other.
        <option key={p.id} value={p.id} disabled={p.id === par[1 - i]}>
          {p.nombre}
        </option>
      ))}
    </Select>
  );
  return (
    <>
      <ChartHead
        title={titulo}
        stat={`El mes de mayor consumo es ${pico(a.indice)} en ${a.nombre} y ${pico(b.indice)} en ${b.nombre}.`}
      >
        {elegir(0, "Primera provincia")}
        {elegir(1, "Segunda provincia")}
      </ChartHead>
      <LineKey
        of={[
          { label: a.nombre, color: ACCENT },
          { label: b.nombre, color: SEGUNDA },
        ]}
      />
      <Plot className="h-[250px] sm:h-[290px]">
        <LineChart data={filas} margin={{ ...PLOT_MARGIN, right: 16 }}>
          <Grid />
          {BaseAxis({
            dataKey: "mes",
            tickFormatter: (m: string) => m.slice(0, 3),
            interval: "equidistantPreserveStart",
            minTickGap: 8,
          })}
          <ValueAxis
            scale={niceTicks(Math.min(...todos), Math.max(...todos), 5)}
            width={52}
            tickFormatter={signo}
          />
          <ReferenceLine y={0} stroke={MUTED} />
          <ChartTooltip<Fila>>
            {(f) => (
              <TipCard title={f.mes} width={200}>
                <TipRow
                  label={a.nombre}
                  color={ACCENT}
                  weight="medium"
                  value={signo(f.a)}
                />
                <TipRow
                  label={b.nombre}
                  color={SEGUNDA}
                  weight="medium"
                  value={signo(f.b)}
                />
              </TipCard>
            )}
          </ChartTooltip>
          <SeriesLine dataKey="a" color={ACCENT} />
          <SeriesLine dataKey="b" color={SEGUNDA} />
        </LineChart>
      </Plot>
      <div className="mt-4">
        <DataTable rows={filas} rowKey={(f) => f.mes} columns={columnas} />
      </div>
    </>
  );
}
