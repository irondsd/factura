"use client";

import { type ReactNode, useState } from "react";
import { LineChart } from "recharts";
import {
  ACCENT,
  BaseAxis,
  ChartHead,
  ChartTooltip,
  Grid,
  LineKey,
  PLOT_MARGIN,
  Plot,
  TipCard,
  TipRow,
  ValueAxis,
} from "@/components/figures/chart-kit";
import { SeriesLine } from "@/components/figures/chart-line";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { indice, pct } from "@/components/figures/formato";
import { SegmentedControl, Select } from "@/components/ui";
import {
  jurisdiccion,
  jurisdicciones,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import { niceTicks } from "@/lib/svg-chart";

// The two yearly charts of the human development and education pages.

// ── The index ─────────────────────────────────────────────────────────────

type FilaIdh = {
  anio: number;
  arg: number;
  bra: number;
  chl: number;
  ury: number;
};

/** Four hues told apart by every common form of colour blindness, the same
 * four as in the internet charts. */
const PAISES = [
  { id: "arg", label: "Argentina", color: ACCENT },
  { id: "chl", label: "Chile", color: "#2b6cb0" },
  { id: "ury", label: "Uruguay", color: "#2a9d8f" },
  { id: "bra", label: "Brasil", color: "#7b4bab" },
] as const;

export function IdhChart({
  title,
  stat,
  rows,
}: {
  title: string;
  stat: ReactNode;
  rows: FilaIdh[];
}) {
  const valores = rows.flatMap((r) => PAISES.map((p) => r[p.id]));
  return (
    <>
      <ChartHead title={title} stat={stat} />
      <LineKey of={PAISES} />
      <Plot className="h-[260px] sm:h-[310px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          {BaseAxis({
            dataKey: "anio",
            ticks: rows.filter((r) => r.anio % 5 === 0).map((r) => r.anio),
            interval: "preserveStartEnd",
            minTickGap: 12,
          })}
          <ValueAxis
            scale={niceTicks(Math.min(...valores), Math.max(...valores), 5)}
            width={48}
            tickFormatter={(v: number) => v.toFixed(2).replace(".", ",")}
          />
          <ChartTooltip<FilaIdh>>
            {(r) => (
              <TipCard title={r.anio} width={170}>
                {[...PAISES]
                  .sort((a, b) => r[b.id] - r[a.id])
                  .map((p) => (
                    <TipRow
                      key={p.id}
                      label={p.label}
                      color={p.color}
                      weight={p.id === "arg" ? "strong" : "medium"}
                      value={indice(r[p.id])}
                    />
                  ))}
              </TipCard>
            )}
          </ChartTooltip>
          {PAISES.map((p) => (
            <SeriesLine key={p.id} dataKey={p.id} color={p.color} />
          ))}
        </LineChart>
      </Plot>
    </>
  );
}

// ── Dropout and overage ───────────────────────────────────────────────────

type Lugar = JurisdiccionId | "pais";
type Medida = "abandono" | "sobreedad";
type FilaEscuela = { anio: string } & Record<
  Medida,
  Partial<Record<Lugar, number | null>>
>;

const PROVINCIA = "#2b6cb0";
const SOBRE: Record<Medida, string> = {
  abandono: "No volvieron al año siguiente",
  sobreedad: "Con más edad que la de su curso",
};

export function EscuelaChart({
  title,
  stats,
  rows,
}: {
  title: string;
  /** The line under the title for each measure, written on the server. */
  stats: Record<Medida, ReactNode>;
  rows: FilaEscuela[];
}) {
  const [medida, setMedida] = useState<Medida>("abandono");
  const [lugar, setLugar] = useState<JurisdiccionId | "">("");
  const j = lugar ? jurisdiccion(lugar) : null;
  const plano = rows
    .map((r) => ({
      anio: r.anio,
      pais: r[medida].pais ?? null,
      provincia: lugar ? (r[medida][lugar] ?? null) : null,
    }))
    .filter((r) => r.pais !== null);
  type Punto = (typeof plano)[number];
  // One scale for every province, so that choosing another moves the line and
  // not the axis.
  const alto = Math.max(
    ...rows.flatMap((r) => Object.values(r[medida]).map((v) => v ?? 0)),
  );
  const valor = (v: number | null | undefined) => (v == null ? "–" : pct(v));
  // The country's two measures until a province is chosen; then that province
  // beside the country, in the measure the chart shows.
  const columnas: [string, (r: FilaEscuela) => number | null | undefined][] =
    j && lugar
      ? [
          [j.corto ?? j.nombre, (r) => r[medida][lugar]],
          ["Todo el país", (r) => r[medida].pais],
        ]
      : [
          ["Abandono al año siguiente", (r) => r.abandono.pais],
          ["Sobreedad", (r) => r.sobreedad.pais],
        ];
  const tabla: DataColumn<FilaEscuela>[] = [
    {
      header: !j
        ? "Todo el país"
        : medida === "abandono"
          ? "Abandono al año siguiente"
          : "Sobreedad",
      rowHeader: true,
      cellClassName: "text-left",
      cell: (r) => r.anio,
    },
    ...columnas.map(([header, de]) => ({
      header,
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (r: FilaEscuela) => valor(de(r)),
    })),
  ];
  const rotulo = (anio: string) =>
    medida === "abandono" ? `De ${anio} a ${Number(anio) + 1}` : anio;
  return (
    <>
      <ChartHead title={title} stat={stats[medida]}>
        <SegmentedControl<Medida>
          label="Qué muestra el gráfico"
          value={medida}
          onChange={setMedida}
          options={[
            { value: "abandono", label: "Abandono" },
            { value: "sobreedad", label: "Sobreedad" },
          ]}
        />
        <Select
          aria-label="Provincia para comparar"
          value={lugar}
          onChange={(e) => setLugar(e.target.value as JurisdiccionId | "")}
          className="w-full sm:w-[210px]"
        >
          <option value="">Compará una provincia</option>
          {jurisdicciones.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </Select>
      </ChartHead>
      <LineKey
        of={[
          { label: "Todo el país", color: ACCENT },
          ...(j ? [{ label: j.nombre, color: PROVINCIA }] : []),
        ]}
      />
      <Plot className="h-[240px] sm:h-[280px]">
        <LineChart data={plano} margin={PLOT_MARGIN}>
          <Grid />
          {BaseAxis({
            dataKey: "anio",
            interval: "preserveStartEnd",
            minTickGap: 12,
          })}
          <ValueAxis
            scale={niceTicks(0, alto, 4)}
            width={44}
            tickFormatter={(v: number) => `${v} %`}
          />
          <ChartTooltip<Punto>>
            {(r) => (
              <TipCard title={rotulo(r.anio)} note={SOBRE[medida]} width={210}>
                {j && r.provincia !== null && (
                  <TipRow
                    label={j.corto ?? j.nombre}
                    color={PROVINCIA}
                    weight="strong"
                    value={pct(r.provincia)}
                  />
                )}
                <TipRow
                  label="Todo el país"
                  color={ACCENT}
                  weight="medium"
                  value={pct(r.pais)}
                />
              </TipCard>
            )}
          </ChartTooltip>
          <SeriesLine dataKey="pais" color={ACCENT} />
          {j && <SeriesLine dataKey="provincia" color={PROVINCIA} />}
        </LineChart>
      </Plot>
      <div className="mt-4">
        <DataTable
          // The last school year has no dropout rate yet.
          rows={rows.filter((r) => !j || r[medida].pais != null).toReversed()}
          rowKey={(r) => r.anio}
          columns={tabla}
        />
      </div>
    </>
  );
}
