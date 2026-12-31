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
import { SegmentedControl } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";
import {
  conDecimal,
  cuenta,
  mbps,
  pct,
  pesos,
} from "@/components/figures/formato";

// The two quarterly charts of the internet pages. The periods are ENACOM's:
// "2026Q2".

const corto = (periodo: string) =>
  `${periodo.slice(5)}.º trim. ${periodo.slice(0, 4)}`;

/** A tick at each year's first quarter. */
const EjeTrimestres = ({ rows }: { rows: readonly { periodo: string }[] }) => (
  <BaseAxis
    dataKey="periodo"
    ticks={rows.filter((r) => r.periodo.endsWith("Q1")).map((r) => r.periodo)}
    tickFormatter={(p: string) => p.slice(0, 4)}
    interval="preserveStartEnd"
    minTickGap={12}
  />
);

// ── Connections by technology ─────────────────────────────────────────────

export type FilaTecnologia = {
  periodo: string;
  fibra: number;
  cable: number;
  adsl: number;
  otros: number;
  total: number;
};

/** Four hues told apart by every common form of colour blindness, checked as a
 * set against --card. */
const TECNOLOGIAS = [
  { id: "fibra", label: "Fibra óptica", color: ACCENT },
  { id: "cable", label: "Cablemódem", color: "#2b6cb0" },
  { id: "otros", label: "Satélite, inalámbrico y otros", color: "#2a9d8f" },
  { id: "adsl", label: "ADSL (línea telefónica)", color: "#7b4bab" },
] as const;

export function TecnologiasChart({
  title,
  stat,
  rows,
}: {
  title: string;
  stat: ReactNode;
  rows: FilaTecnologia[];
}) {
  const alto = Math.max(
    ...rows.flatMap((r) => TECNOLOGIAS.map((t) => r[t.id])),
  );
  return (
    <>
      <ChartHead title={title} stat={stat} />
      <LineKey of={TECNOLOGIAS} />
      <Plot className="h-[260px] sm:h-[310px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          {EjeTrimestres({ rows })}
          <ValueAxis
            scale={niceTicks(0, alto, 4)}
            width={44}
            tickFormatter={(v: number) => (v === 0 ? "0" : `${v / 1e6} M`)}
          />
          <ChartTooltip<FilaTecnologia>>
            {(r) => (
              <TipCard title={corto(r.periodo)} width={230}>
                {[...TECNOLOGIAS]
                  .sort((a, b) => r[b.id] - r[a.id])
                  .map((t) => (
                    <TipRow
                      key={t.id}
                      label={t.label}
                      color={t.color}
                      weight="medium"
                      value={pct((100 * r[t.id]) / r.total)}
                    />
                  ))}
                <TipRow
                  label="Conexiones"
                  swatch={false}
                  value={cuenta(r.total)}
                />
              </TipCard>
            )}
          </ChartTooltip>
          {TECNOLOGIAS.map((t) => (
            <SeriesLine key={t.id} dataKey={t.id} color={t.color} />
          ))}
        </LineChart>
      </Plot>
    </>
  );
}

// ── Revenue per connection ────────────────────────────────────────────────

export type FilaPrecio = {
  periodo: string;
  nominal: number;
  real: number;
  porMega: number;
  mbps: number;
};

type Vista = "real" | "porMega" | "nominal";

export function PrecioChart({
  title,
  stats,
  rows,
}: {
  title: string;
  /** The line under the title for each view, written on the server. */
  stats: Record<Vista, ReactNode>;
  rows: FilaPrecio[];
}) {
  const [vista, setVista] = useState<Vista>("real");
  const alto = Math.max(...rows.map((r) => r[vista]));
  return (
    <>
      <ChartHead title={title} stat={stats[vista]}>
        <SegmentedControl<Vista>
          label="Cómo ver el precio"
          value={vista}
          onChange={setVista}
          options={[
            { value: "real", label: "Descontada la inflación" },
            { value: "porMega", label: "Por mega" },
            { value: "nominal", label: "En pesos de cada momento" },
          ]}
        />
      </ChartHead>
      <Plot className="h-[260px] sm:h-[310px]">
        <LineChart data={rows} margin={PLOT_MARGIN}>
          <Grid />
          {EjeTrimestres({ rows })}
          <ValueAxis
            scale={niceTicks(0, alto, 4)}
            width={64}
            tickFormatter={(v: number) => pesos(v)}
          />
          <ChartTooltip<FilaPrecio>>
            {(r) => (
              <TipCard title={corto(r.periodo)} width={240}>
                <TipRow
                  label="Descontada la inflación"
                  swatch={false}
                  weight={vista === "real" ? "strong" : "muted"}
                  value={pesos(r.real)}
                />
                <TipRow
                  label="Por mega"
                  swatch={false}
                  weight={vista === "porMega" ? "strong" : "muted"}
                  value={pesos(r.porMega)}
                />
                <TipRow
                  label="En pesos de ese momento"
                  swatch={false}
                  weight={vista === "nominal" ? "strong" : "muted"}
                  value={pesos(r.nominal)}
                />
                <TipRow
                  label="Velocidad contratada"
                  swatch={false}
                  value={
                    r.mbps < 20 ? `${conDecimal(r.mbps)} Mbps` : mbps(r.mbps)
                  }
                />
              </TipCard>
            )}
          </ChartTooltip>
          <SeriesLine dataKey={vista} color={ACCENT} />
        </LineChart>
      </Plot>
    </>
  );
}
