"use client";

import type { ReactElement, ReactNode } from "react";
import {
  CartesianGrid,
  type CartesianGridProps,
  ResponsiveContainer,
  Tooltip,
  type TooltipProps,
  XAxis,
  type XAxisProps,
  YAxis,
  type YAxisProps,
} from "recharts";
import { cn } from "@/lib/cn";

// The parts the content figures' charts are drawn from: the same axes, grid,
// tooltip and heading in every one of them, so a new chart is its data, its
// lines and its words.
//
// Parts rather than one configurable chart. What differs between two figures is
// the figure — a tariff is drawn in steps because it does not drift, a missing
// month is a hole because nobody observed it — and a chart that took all of
// that as options would be harder to read than recharts is. So a chart is still
// written in recharts, and everything here passes extra props straight through.
//
// ── What only some charts draw is in a file of its own ────────────────────
// `chart-line`, `chart-marks` and `chart-scatter`, one per piece of recharts
// they need. A bundler ships a shared module whole, so a line drawn from here
// would be downloaded by every page with a bar chart on it. Keep it that way:
// this file imports only what every chart uses.
//
// ── Import it from an `Impl` file only ────────────────────────────────────
// It brings recharts with it. A figure's server half reaches the chart through
// its lazy boundary; see `content-system/components/boundaries.test.ts`.

export const AXIS = "var(--line)";
export const ACCENT = "var(--accent)";
export const MUTED = "var(--muted)";

const tickStyle = {
  fontSize: 11,
  fill: MUTED,
  fontFamily: "var(--font-mono)",
} as const;

/** Text written inside the plot: an axis title, a marker, a band. */
export const plotLabel = { ...tickStyle, fontSize: 10 } as const;

/** The space around the plot. The axes bring their own width and height. */
export const PLOT_MARGIN = { top: 8, right: 8, left: 0, bottom: 0 } as const;

// ── Numbers ───────────────────────────────────────────────────────────────

/** A percentage to one decimal, for a tooltip or a stat line. */
export const pct1 = (v: number) => `${v.toFixed(1).replace(".", ",")} %`;

/** A percentage on an axis, where a round one drops its decimal. The unit stays:
 * four or five ticks is few enough that repeating it costs nothing. */
export const pctAxis = (v: number) =>
  `${(Math.round(v * 10) / 10).toString().replace(".", ",")} %`;

/** The year of a `YYYY-MM` period. The month belongs in the tooltip. */
export const yearOf = (period: string) => period.slice(0, 4);

/** What a value axis covers and where its gridlines go. `niceTicks` returns
 * one, and is the usual way to get it. */
export type Scale = { ticks: number[]; lo: number; hi: number };

// ── Around the plot ───────────────────────────────────────────────────────

/** The figure's title and its stat line, with the control that switches the
 * view beside them.
 *
 * The stat line is the figure's numbers as text. The plot waits for the browser
 * to measure a box; this is in the page's HTML from the start, and it sits next
 * to the control so it can never describe the view that is not showing. */
export function ChartHead({
  title,
  stat,
  pinned = false,
  children,
}: {
  title: ReactNode;
  stat: ReactNode;
  /** Keep the control in the top corner on a phone too, instead of letting it
   * wrap under the title. For one small enough to share the line. */
  pinned?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex items-start justify-between gap-x-4 gap-y-3",
        !pinned && "flex-wrap",
      )}
    >
      <div className="min-w-0">
        <h3 className="font-mono text-micro uppercase tracking-label-wide text-muted m-0 scroll-mt-24">
          {title}
        </h3>
        <p className="font-prose text-xs text-muted mt-1.5 opacity-85 leading-[1.6]">
          {stat}
        </p>
      </div>
      {children && (
        <div className={pinned ? "flex-none" : "flex flex-wrap gap-2"}>
          {children}
        </div>
      )}
    </div>
  );
}

/** The box a chart is drawn in. `className` sets its height, and it needs one:
 * recharts draws nothing until it has measured, so a box without a height
 * collapses and then jumps. */
export function Plot({
  className,
  children,
}: {
  className: string;
  children: ReactElement;
}) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** Which line is which, for a chart whose lines cannot be hidden. For one where
 * they can, use `Legend` from `charts/primitives`. */
export function LineKey({
  of,
}: {
  of: readonly { label: string; color: string }[];
}) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-3 list-none p-0 m-0">
      {of.map((s) => (
        <li
          key={s.label}
          className="flex items-center gap-1.5 font-mono text-[11px] text-muted"
        >
          <span
            className="w-3 h-[3px] inline-block shrink-0"
            style={{ background: s.color }}
          />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

// ── Axes ──────────────────────────────────────────────────────────────────

/** Horizontal gridlines; `vertical` adds the other set, for a scatter. */
export function Grid({ vertical = false, ...props }: CartesianGridProps) {
  return (
    <CartesianGrid
      stroke={AXIS}
      strokeDasharray="2 3"
      vertical={vertical}
      {...props}
    />
  );
}

/** The axis along the bottom. */
export function BaseAxis(props: XAxisProps) {
  return (
    <XAxis
      tick={tickStyle}
      axisLine={{ stroke: AXIS }}
      tickLine={false}
      {...props}
    />
  );
}

/** The axis of a monthly series: a year at each January, however wide the plot
 * is drawn. */
export function YearAxis({
  rows,
  ...props
}: XAxisProps & { rows: readonly { period: string }[] }) {
  return (
    <BaseAxis
      dataKey="period"
      ticks={rows.filter((r) => r.period.endsWith("-01")).map((r) => r.period)}
      tickFormatter={yearOf}
      interval="preserveStartEnd"
      {...props}
    />
  );
}

/** The axis up the side. `width` has to fit the longest label on one line. */
export function ValueAxis({
  scale,
  ...props
}: Omit<YAxisProps, "scale" | "domain" | "ticks"> & { scale: Scale }) {
  return (
    <YAxis
      domain={[scale.lo, scale.hi]}
      ticks={scale.ticks}
      tick={tickStyle}
      axisLine={false}
      tickLine={false}
      {...props}
    />
  );
}

// ── In the plot ───────────────────────────────────────────────────────────

/** The dot on the hovered point. */
export const activeDot = (color: string, r = 3.5) => ({
  r,
  fill: color,
  stroke: "var(--card)",
});

/** The fill under an area, fading to the baseline. Point the area at it with
 * `fill="url(#id)"`; the id has to be unique on the page. */
export function Fade({
  id,
  color,
  from,
}: {
  id: string;
  color: string;
  from: number;
}) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity={from} />
        <stop offset="100%" stopColor={color} stopOpacity={0.02} />
      </linearGradient>
    </defs>
  );
}

// ── The tooltip ───────────────────────────────────────────────────────────

const CURSORS = {
  line: { stroke: AXIS, strokeDasharray: "3 3" },
  bar: { fill: "var(--accent-soft)" },
};

/** The tooltip, given the hovered row:
 *
 *     <ChartTooltip<Fila>>{(fila) => <TipCard …/>}</ChartTooltip>
 */
export function ChartTooltip<Row>({
  cursor = "line",
  children,
}: {
  /** What marks the hovered point: a dashed line, or the lit column behind a
   * bar. */
  cursor?: keyof typeof CURSORS | TooltipProps["cursor"];
  children: (row: Row) => ReactNode;
}) {
  return (
    <Tooltip
      cursor={cursor === "line" || cursor === "bar" ? CURSORS[cursor] : cursor}
      isAnimationActive={false}
      content={({ active, payload }) => {
        const row = active
          ? (payload?.[0]?.payload as Row | undefined)
          : undefined;
        return row ? children(row) : null;
      }}
    />
  );
}

export function TipCard({
  title,
  note,
  width,
  children,
}: {
  title: ReactNode;
  /** Small print under a rule: a source's footnote, a provisional figure. */
  note?: ReactNode;
  /** Minimum width in px, so the card holds still as the numbers change. */
  width?: number;
  children?: ReactNode;
}) {
  return (
    <div className={tipCard} style={{ minWidth: width }}>
      <div className="uppercase tracking-[0.14em] text-muted mb-1.5">
        {title}
      </div>
      {children}
      {note && (
        <div className="text-muted mt-2 pt-1.5 border-t border-line leading-[1.5]">
          {note}
        </div>
      )}
    </div>
  );
}

/** The card on its own, for the tooltip whose contents are not a `TipCard`'s. */
export const tipCard =
  "rounded-md bg-card border border-line py-2 px-2.5 font-mono text-micro text-ink shadow-[0_2px_8px_rgba(0,0,0,0.08)]";

const TIP_WEIGHTS = {
  strong: "font-semibold",
  medium: "font-medium",
  muted: "text-muted",
} as const;

export function TipRow({
  label,
  value,
  color,
  outlined = false,
  swatch = true,
  weight = "muted",
}: {
  label: ReactNode;
  value: ReactNode;
  /** The colour this value is drawn in. Without one the swatch's space is kept,
   * so the labels line up with the rows that have it. */
  color?: string;
  /** A value the chart is not drawing, beside one it is. */
  outlined?: boolean;
  /** `false` where no row of the card has a colour. */
  swatch?: boolean;
  /** The plotted value is `strong`; what is there for context is `muted`. */
  weight?: keyof typeof TIP_WEIGHTS;
}) {
  return (
    <div className="flex items-center gap-2.5 mt-[3px]">
      {swatch && (
        <span
          className="w-2 h-2 inline-block shrink-0"
          style={
            outlined
              ? { boxShadow: `inset 0 0 0 1px ${color}` }
              : { background: color }
          }
        />
      )}
      <span className="flex-1 text-muted">{label}</span>
      <span className={TIP_WEIGHTS[weight]}>{value}</span>
    </div>
  );
}

/** The visible series of one row, highest first. Ranked rather than in a fixed
 * order because the reason to hover a chart of many lines is to find out who is
 * on top at that moment. */
export function ranked<S extends { id: string }>(
  row: Record<string, unknown>,
  series: readonly S[],
  hidden: ReadonlySet<string>,
): (S & { value: number })[] {
  return series
    .filter((s) => !hidden.has(s.id) && typeof row[s.id] === "number")
    .map((s) => ({ ...s, value: row[s.id] as number }))
    .sort((a, b) => b.value - a.value);
}
