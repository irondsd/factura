"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCallback, useState } from "react";
import { cn } from "@/lib/cn";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { formatMonth, formatMonthShort, formatMoney } from "@/lib/format";
import type { Slice } from "@/lib/insights";
import { Delta, Legend } from "./primitives";

export * from "./primitives";
export * from "./RangeControl";

/** Selection state for togglable chart legends: a set of hidden ids plus a
 * toggle. Empty set = everything shown, which is the default. */
function useHiddenSet() {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const toggle = useCallback((id: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  return { hidden, toggle };
}

const AXIS = "var(--line)";
const tickStyle = {
  fontSize: 10,
  fill: "var(--muted)",
  fontFamily: "var(--font-mono)",
} as const;

function abbrev(v: number, currency: string): string {
  if (currency === "USD") return "$" + Math.round(v);
  if (currency === "IDX" || currency === "UNIT") return String(Math.round(v));
  if (v >= 1_000_000) return "$" + (v / 1_000_000).toFixed(1) + "M";
  if (v >= 1000) return "$" + Math.round(v / 1000) + "k";
  return "$" + Math.round(v);
}

/** Exact value for tooltips — money for ARS/USD, plain rounded for index/unit lenses. */
function formatExact(v: number, currency: string): string {
  if (currency === "IDX" || currency === "UNIT") return String(Math.round(v));
  return formatMoney(v, currency === "USD" ? "USD" : "ARS");
}

const tooltipBox =
  "rounded-md bg-card border border-line py-2 px-2.5 font-mono text-micro text-ink shadow-[0_2px_8px_rgba(0,0,0,0.08)]";

const tooltipHeader = "uppercase tracking-[0.14em] text-muted mb-1.5";

type TipPayload = {
  name?: string | number;
  value?: number | string | readonly (string | number)[];
  color?: string;
  dataKey?: string | number | ((obj: unknown) => unknown);
  /** The whole row the hovered point came from — recharts hands every payload
   * entry the same object. See `prevKey` for what the line charts stash there. */
  payload?: Record<string, unknown>;
};

/** Where <LineChartFx> parks a series' previous-month value on each row, so the
 * tooltip can show the change without knowing the index it's hovering. Prefixed
 * with a character no series label starts with, and never given to a <Line>. */
const prevKey = (label: string) => `__prev:${label}`;

/** Month-over-month change, in percent. Null whenever there's nothing honest to
 * divide by: no previous month in range, a gap in the series, or a previous
 * month of exactly zero (which makes any rise an infinite one). */
function momPct(current: number, prev: unknown): number | null {
  if (typeof prev !== "number" || !isFinite(prev) || prev === 0) return null;
  return ((current - prev) / prev) * 100;
}

type Segment = { id: string; name: string; value: number; color: string };

/** Stacked-bar tooltip: every vendor's exact amount for the hovered month + total. */
function StackTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: readonly TipPayload[];
  label?: string | number;
  currency: string;
}) {
  const t = useT("charts");
  const locale = useLocale();
  if (!active || !payload || payload.length === 0) return null;
  // Each slot Bar carries the whole month's row; read the sorted segments off it.
  const row = (payload[0] as { payload?: { _segments?: Segment[] } }).payload;
  const segments = (row?._segments ?? [])
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);
  if (segments.length === 0) return null;
  const total = segments.reduce((a, s) => a + s.value, 0);
  return (
    <div className={tooltipBox}>
      <div className={tooltipHeader}>
        {typeof label === "string" ? formatMonth(label, locale) : ""}
      </div>
      {segments.map((s) => (
        <div key={s.id} className="flex items-center gap-2 mt-[3px]">
          <span
            className="w-2 h-2 inline-block shrink-0"
            style={{ background: s.color }}
          />
          <span className="flex-1 text-muted">{s.name}</span>
          <span className="font-medium">{formatExact(s.value, currency)}</span>
        </div>
      ))}
      <div className="flex justify-between gap-4 mt-[7px] pt-1.5 border-t border-line">
        <span className="text-muted">{t.total}</span>
        <span className="font-semibold">{formatExact(total, currency)}</span>
      </div>
    </div>
  );
}

/** Single/multi-series line tooltip: exact value per series for the hovered
 * month, plus its change from the month before where there is one. The delta is
 * the thing a reader is actually after — "is this up or down?" — and reading it
 * off the slope of a line is guesswork. Series with no previous reading simply
 * don't get a chip, and the "vs. last month" caption only appears when at least
 * one of them did, so a first month says nothing rather than saying "—". */
function LineTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: readonly TipPayload[];
  label?: string | number;
  currency: string;
}) {
  const t = useT("charts");
  const locale = useLocale();
  if (!active || !payload || payload.length === 0) return null;
  const rows = payload
    .filter((p) => p.value != null)
    .map((p) => ({
      ...p,
      pct: momPct(Number(p.value), p.payload?.[prevKey(String(p.dataKey))]),
    }));
  if (rows.length === 0) return null;
  const anyDelta = rows.some((r) => r.pct != null);
  return (
    <div className={tooltipBox}>
      <div className={tooltipHeader}>
        {typeof label === "string" ? formatMonth(label, locale) : ""}
      </div>
      {rows.map((p) => (
        <div key={String(p.dataKey)} className="flex flex-col">
          <div className="flex items-center gap-2.5 mt-3">
            <span
              className="w-2 h-2 inline-block shrink-0"
              style={{ background: p.color }}
            />
            <span className="flex-1 text-muted">{String(p.name)}</span>
            <span className="font-medium">
              {formatExact(Number(p.value), currency)}
            </span>
          </div>
          {anyDelta && (
            <div className="pt-2 text-muted">
              <span className="w-13 shrink-0 text-right">
                <Delta pct={p.pct} />
              </span>{" "}
              {t.vsPrevMonth}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

type LineSeries = {
  label: string;
  color: string;
  values: (number | null)[];
  dashed?: boolean;
};

/** Multi-series line chart (spend trends, inflation/unit-price lenses). */
export function LineChartFx({
  months,
  series,
  currency = "ARS",
  height = 210,
}: {
  months: string[];
  series: LineSeries[];
  currency?: string;
  height?: number;
}) {
  const locale = useLocale();
  const data = months.map((m, i) => {
    const row: Record<string, number | string | null> = { month: m };
    for (const s of series) {
      row[s.label] = s.values[i] ?? null;
      // Carried for the tooltip's month-over-month chip only — no <Line> reads
      // it, so it never reaches the axes or the drawn geometry.
      row[prevKey(s.label)] = i > 0 ? (s.values[i - 1] ?? null) : null;
    }
    return row;
  });
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={AXIS} strokeDasharray="2 3" vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={(m: string) => formatMonthShort(m, locale)}
          tick={tickStyle}
          axisLine={{ stroke: AXIS }}
          tickLine={false}
          interval="preserveStartEnd"
          minTickGap={24}
        />
        <YAxis
          width={52}
          tick={tickStyle}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => abbrev(v, currency)}
        />
        <Tooltip
          cursor={{ stroke: AXIS, strokeDasharray: "3 3" }}
          isAnimationActive={false}
          content={(props) => <LineTooltip {...props} currency={currency} />}
        />
        {series.map((s) => (
          <Line
            key={s.label}
            type="monotone"
            dataKey={s.label}
            stroke={s.color}
            strokeWidth={2}
            strokeDasharray={s.dashed ? "5 4" : undefined}
            dot={{
              r: 2.4,
              fill: "var(--card)",
              stroke: s.color,
              strokeWidth: 1.5,
            }}
            connectNulls={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * Within-bar segment order. Vendors are ranked once by their total spend across
 * the whole period, and that single ranking fixes the stack order for every month
 * — so segments stay put month to month instead of shuffling. Flip this var:
 *   "desc" — biggest vendor (by period total) at the bottom
 *   "asc"  — biggest vendor at the top
 */
const SEGMENT_SORT: "desc" | "asc" = "desc";

/** Monthly totals stacked by vendor, ranked by period total; incomplete months are dimmed. */
export function StackedBarsFx({
  months,
  stacks,
  vendors,
  currency = "ARS",
  completeFlags,
  height = 220,
  animate = false,
}: {
  months: string[];
  stacks: Record<string, number>[];
  vendors: { id: string; color: string; displayName?: string }[];
  currency?: string;
  completeFlags?: boolean[];
  height?: number;
  /** Grow the bars up from the axis on this render — the entrance out of the
   * skeleton. Off by default so data changes don't replay it; see
   * `useEntranceAnimation`. */
  animate?: boolean;
}) {
  const locale = useLocale();
  // Rank vendors once by their summed spend over the whole period, then use that
  // order for every bar. Recharts draws the first <Bar> at the bottom of the stack,
  // so "desc" (biggest first) puts the biggest vendor on the bottom.
  const periodTotal = (id: string) =>
    stacks.reduce((a, s) => a + (s[id] ?? 0), 0);
  const orderedVendors = [...vendors].sort((a, b) => {
    const diff = periodTotal(b.id) - periodTotal(a.id);
    return SEGMENT_SORT === "desc" ? diff : -diff;
  });
  // Each row carries its segments (in stack order) for the tooltip.
  const data = months.map((m, i) => {
    const stack = stacks[i];
    const _segments: Segment[] = orderedVendors.map((v) => ({
      id: v.id,
      name: v.displayName ?? v.id,
      value: stack[v.id] ?? 0,
      color: v.color,
    }));
    const row: Record<string, number | string | Segment[]> = {
      month: m,
      _segments,
    };
    for (const v of orderedVendors) row[v.id] = stack[v.id] ?? 0;
    return row;
  });
  const complete = (i: number) => !completeFlags || completeFlags[i];
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={AXIS} strokeDasharray="2 3" vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={(m: string) => formatMonthShort(m, locale)}
          tick={tickStyle}
          axisLine={{ stroke: AXIS }}
          tickLine={false}
          interval="preserveStartEnd"
          minTickGap={20}
        />
        <YAxis
          width={52}
          tick={tickStyle}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => abbrev(v, currency)}
        />
        <Tooltip
          cursor={{ fill: "var(--line)", fillOpacity: 0.3 }}
          isAnimationActive={false}
          content={(props) => <StackTooltip {...props} currency={currency} />}
        />
        {orderedVendors.map((v) => (
          <Bar
            key={v.id}
            dataKey={v.id}
            stackId="a"
            fill={v.color}
            isAnimationActive={animate}
            animationDuration={650}
            animationEasing="ease-out"
          >
            {data.map((_, i) => (
              <Cell key={i} fillOpacity={complete(i) ? 1 : 0.4} />
            ))}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * Stacked bars paired with an interactive legend. Clicking a vendor in the
 * legend hides its segment; the bars, tooltip totals, and Y-axis all recompute
 * because the hidden vendors are filtered out of the data the chart receives.
 * The legend still lists every vendor (dimmed when hidden) so they can be
 * toggled back. Selection is local to this chart.
 */
export function SpendOverTime({
  months,
  stacks,
  vendors,
  currency = "ARS",
  completeFlags,
  height = 220,
  className,
  animate = false,
}: {
  months: string[];
  stacks: Record<string, number>[];
  vendors: { id: string; color: string; displayName: string }[];
  currency?: string;
  completeFlags?: boolean[];
  height?: number;
  className?: string;
  animate?: boolean;
}) {
  const { hidden, toggle } = useHiddenSet();
  const shown = vendors.filter((v) => !hidden.has(v.id));
  return (
    <>
      <StackedBarsFx
        months={months}
        stacks={stacks}
        vendors={shown}
        currency={currency}
        completeFlags={completeFlags}
        height={height}
        animate={animate}
      />
      <Legend
        items={vendors.map((v) => ({
          id: v.id,
          label: v.displayName,
          color: v.color,
        }))}
        hidden={hidden}
        onToggle={toggle}
        className={className ?? "mt-3"}
      />
    </>
  );
}

/** Vendor-share donut with a Fraunces center label. */
export function DonutFx({
  slices,
  size = 180,
  thickness = 30,
  centerLabel,
  centerSub,
  animate = false,
}: {
  // `id` keeps Cell keys unique when slices share a label (same vendor name in
  // different properties); falls back to label otherwise.
  slices: { label: string; value: number; color: string; id?: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerSub?: string;
  /** Sweep the ring in on this render — the entrance out of the skeleton. */
  animate?: boolean;
}) {
  const r = size / 2 - 2;
  return (
    <PieChart width={size} height={size}>
      <Pie
        data={slices}
        dataKey="value"
        nameKey="label"
        cx="50%"
        cy="50%"
        innerRadius={r - thickness}
        outerRadius={r}
        startAngle={90}
        endAngle={-270}
        paddingAngle={0.6}
        stroke="none"
        isAnimationActive={animate}
        animationDuration={650}
        animationEasing="ease-out"
      >
        {slices.map((s) => (
          <Cell key={s.id ?? s.label} fill={s.color} />
        ))}
        {centerLabel && (
          <Label
            position="center"
            content={(props) => {
              const vb = props.viewBox as
                | { cx?: number; cy?: number }
                | undefined;
              const cx = vb?.cx ?? size / 2;
              const cy = vb?.cy ?? size / 2;
              return (
                <>
                  <text
                    x={cx}
                    y={cy - 2}
                    textAnchor="middle"
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 600,
                      fontSize: 20,
                      fill: "var(--ink)",
                    }}
                  >
                    {centerLabel}
                  </text>
                  {centerSub && (
                    <text
                      x={cx}
                      y={cy + 15}
                      textAnchor="middle"
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 9,
                        fill: "var(--muted)",
                        letterSpacing: "0.12em",
                        textTransform: "uppercase",
                      }}
                    >
                      {centerSub}
                    </text>
                  )}
                </>
              );
            }}
          />
        )}
      </Pie>
    </PieChart>
  );
}

/** Vendor-share donut paired with its percentage legend list. Used on the
 * Overview and Insights screens. Percentages are computed over the slice total. */
export function VendorShare({
  slices,
  centerLabel,
  centerSub,
  emptyLabel,
  animate = false,
}: {
  slices: Slice[];
  centerLabel?: string;
  centerSub?: string;
  emptyLabel?: string;
  animate?: boolean;
}) {
  const t = useT("charts");
  const { hidden, toggle } = useHiddenSet();
  const empty = emptyLabel ?? t.noCompleteMonths;
  // Hidden vendors drop out of the donut; percentages then recompute over the
  // remaining visible total so the ring always sums to 100% of what's shown.
  const shown = slices.filter((s) => !hidden.has(s.id));
  const total = shown.reduce((a, s) => a + s.value, 0) || 1;
  return (
    <div className="flex flex-wrap items-center gap-4 md:flex-nowrap">
      <DonutFx
        slices={shown}
        centerLabel={centerLabel}
        centerSub={centerSub}
        animate={animate}
      />
      <div className="flex flex-col gap-2 flex-1">
        {slices.map((s) => {
          const isHidden = hidden.has(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => toggle(s.id)}
              aria-pressed={!isHidden}
              className={cn(
                "flex items-center gap-2 border-none bg-transparent p-0 text-left cursor-pointer transition-opacity",
                isHidden ? "opacity-40" : "opacity-100",
              )}
            >
              <span
                className="inline-block w-2.5 h-2.5 flex-none"
                style={{
                  background: isHidden ? "transparent" : s.color,
                  boxShadow: isHidden
                    ? `inset 0 0 0 1px ${s.color}`
                    : undefined,
                }}
              />
              <span className="font-mono text-xs flex-1">{s.label}</span>
              <span className="font-mono text-xs font-medium">
                {isHidden ? "—" : `${Math.round((s.value / total) * 100)}%`}
              </span>
            </button>
          );
        })}
        {slices.length === 0 && (
          <span className="font-mono text-xs text-muted">{empty}</span>
        )}
      </div>
    </div>
  );
}

/** Tiny inline trend line with a dot on the last point. */
export function SparklineFx({
  values,
  color,
  width = 96,
  height = 28,
}: {
  values: (number | null)[];
  color: string;
  width?: number;
  height?: number;
}) {
  const data = values.map((v, i) => ({ i, v }));
  const lastIdx = values.length - 1;
  return (
    <LineChart
      width={width}
      height={height}
      data={data}
      margin={{ top: 3, right: 3, bottom: 3, left: 3 }}
    >
      <Line
        type="monotone"
        dataKey="v"
        stroke={color}
        strokeWidth={1.5}
        connectNulls
        isAnimationActive={false}
        dot={(props: {
          cx?: number;
          cy?: number;
          index?: number;
          value?: number | null;
        }) =>
          props.index === lastIdx && props.value != null && props.cx != null ? (
            <circle key="last" cx={props.cx} cy={props.cy} r={2} fill={color} />
          ) : (
            <g key={props.index} />
          )
        }
      />
    </LineChart>
  );
}
