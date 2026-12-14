"use client";

import type { ReactNode } from "react";

/**
 * Chart tokens.
 * Single-series charts use the brand accent. Multi-series charts use a validated,
 * CVD-safe categorical order stepped for dark surfaces (fixed order — never cycled).
 */
export const CHART = {
  accent: "var(--chart-accent)",
  grid: "var(--chart-grid)",
  axis: "var(--color-subtle)",
  surface: "var(--color-card)",
  label: "var(--color-muted)",
  categorical: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
};

export const axisProps = {
  stroke: CHART.axis,
  tick: { fill: CHART.axis, fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;

interface TooltipEntry {
  name?: string | number;
  value?: unknown;
  color?: string;
  fill?: string;
  dataKey?: unknown;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?: any;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
  formatter?: (value: number, name: string) => ReactNode;
  labelFormatter?: (label: string | number) => ReactNode;
}

export function ChartTooltip({ active, payload, label, formatter, labelFormatter }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-36 rounded-xl border border-line bg-card/95 px-3 py-2.5 text-xs shadow-2xl shadow-black/30 backdrop-blur">
      {label !== undefined && label !== "" && (
        <p className="mb-1.5 font-medium text-fg">{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      <div className="space-y-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: p.payload?.fill ?? p.color ?? p.fill }} />
              {String(p.name ?? p.dataKey ?? "")}
            </span>
            <span className="font-semibold tabular-nums text-fg">
              {formatter ? formatter(Number(p.value), String(p.name ?? p.dataKey)) : String(p.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string; value?: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5 text-xs text-muted">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: it.color }} />
          {it.label}
          {it.value !== undefined && <span className="font-medium text-fg">{it.value}</span>}
        </li>
      ))}
    </ul>
  );
}
