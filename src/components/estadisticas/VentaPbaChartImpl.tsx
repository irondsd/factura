"use client";

import { useState } from "react";
import { Line, LineChart, Tooltip } from "recharts";
import {
  ACCENT,
  AXIS,
  BaseAxis,
  ChartHead,
  Grid,
  Plot,
  ValueAxis,
  tipCard,
} from "@/components/figures/chart-kit";
import { SegmentedControl } from "@/components/ui";
import { niceTicks } from "@/lib/svg-chart";

// The interactive half of the history figure on
// /estadisticas/precio-m2-provincia-buenos-aires. The `<figure>` shell — the
// caption and the source note — stays in the server component that renders
// this, and so does the formatting: this takes rows that are already shaped and
// already labelled, so the axis and the tooltip can never round a figure
// differently from the prose beside them.
//
// ── Why the picker is on this side of the seam ────────────────────────────
// It changes the stat line as well as the plot, and a stat line still quoting
// the north under a chart showing the south is worse than no stat line. A
// client component is server-rendered too, so the initial HTML carries the
// heading, the figures and the control; only the plot waits for the browser.
//
// ── Gaps are drawn as gaps ────────────────────────────────────────────────
// `connectNulls` is deliberately off. Two months are missing from the series —
// nothing was captured in 2026-02, and one report failed to appear in
// 2026-04 — and bridging them would draw a straight line through a month
// nobody observed. A broken line is the honest rendering of a broken record.

export type SerieRow = {
  /** `YYYY-MM`, the join key. */
  period: string;
  /** Axis label, already short. */
  label: string;
  /** One key per partido id, `null` where that month has no figure. */
  [partido: string]: string | number | null;
};

export type PartidoOption = {
  id: string;
  label: string;
  /** The stat line for this partido, formatted by the server. */
  stat: string;
};

export type ZonaOption = {
  id: string;
  label: string;
  partidos: PartidoOption[];
};

export function VentaPbaSerie({
  rows,
  zonas,
  initial,
  unit,
}: {
  rows: SerieRow[];
  zonas: ZonaOption[];
  initial: string;
  unit: string;
}) {
  const [zona, setZona] = useState(initial);
  const active = zonas.find((z) => z.id === zona) ?? zonas[0];

  const values = active.partidos.flatMap((p) =>
    rows.map((r) => r[p.id]).filter((v): v is number => typeof v === "number"),
  );
  const scale = niceTicks(Math.min(...values), Math.max(...values), 4);

  return (
    <div>
      <ChartHead
        title="Cómo se movió el precio, mes a mes"
        stat={
          <>
            {active.label} · {unit}
          </>
        }
      >
        <SegmentedControl
          label="Zona"
          options={zonas.map((z) => ({ value: z.id, label: z.label }))}
          value={zona}
          onChange={setZona}
        />
      </ChartHead>

      {/* Fixed height: ResponsiveContainer renders nothing until it has
          measured, so an auto-height wrapper collapses and then jumps. */}
      <Plot className="h-[320px] w-full">
        <LineChart
          data={rows}
          margin={{ top: 6, right: 8, bottom: 0, left: -8 }}
        >
          <Grid strokeDasharray="2 4" />
          <BaseAxis dataKey="label" minTickGap={16} />
          <ValueAxis scale={scale} width={54} />
          <Tooltip
            cursor={{ stroke: AXIS }}
            content={({ active: on, payload, label }) =>
              !on || !payload?.length ? null : (
                <div className={tipCard}>
                  <div className="text-muted mb-1">{label}</div>
                  {[...payload]
                    .sort((a, b) => (b.value as number) - (a.value as number))
                    .map((p) => (
                      <div key={p.dataKey as string}>
                        <span style={{ color: p.color }}>■</span>{" "}
                        {active.partidos.find((x) => x.id === p.dataKey)?.label}{" "}
                        <span className="tabular-nums">
                          US$ {Number(p.value).toLocaleString("es-AR")}
                        </span>
                      </div>
                    ))}
                </div>
              )
            }
          />
          {active.partidos.map((p, i) => (
            <Line
              key={p.id}
              type="monotone"
              dataKey={p.id}
              stroke={ACCENT}
              strokeOpacity={
                1 - (i / Math.max(active.partidos.length, 1)) * 0.72
              }
              strokeWidth={1.6}
              dot={false}
              // See the header: a missing month is a hole, not a straight
              // line between the months either side of it.
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </Plot>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 list-none p-0 m-0">
        {active.partidos.map((p, i) => (
          <li
            key={p.id}
            className="font-mono text-[11px] text-muted leading-[1.6]"
          >
            <span
              aria-hidden
              className="inline-block w-2.5 h-[2px] align-middle mr-1.5"
              style={{
                background: ACCENT,
                opacity: 1 - (i / Math.max(active.partidos.length, 1)) * 0.72,
              }}
            />
            <span className="text-ink">{p.label}</span> {p.stat}
          </li>
        ))}
      </ul>
    </div>
  );
}
