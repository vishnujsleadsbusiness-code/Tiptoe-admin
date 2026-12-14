"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardHeader, ChartTooltip, CHART, axisProps } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { categoryPerformance, lastNDays, lastNMonths, pctChange, statusCounts } from "@/lib/analytics";
import type { Category, Order, Product } from "@/types";
import { cn } from "@/utils/cn";
import { compactIndian, formatNumber } from "@/utils/format";

function Segmented<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { label: string; value: T }[] }) {
  return (
    <div className="flex rounded-lg border border-line bg-bg/60 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            value === o.value ? "bg-card-2 text-fg shadow" : "text-subtle hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Monthly revenue ---------------- */

export function MonthlyRevenueChart({ orders }: { orders: Order[] }) {
  const fmt = useCurrency();
  const [months, setMonths] = useState(12);
  const data = useMemo(() => lastNMonths(orders, months), [orders, months]);
  const total = data.reduce((a, p) => a + p.revenue, 0);
  const half = Math.floor(data.length / 2);
  const recent = data.slice(half).reduce((a, p) => a + p.revenue, 0);
  const prior = data.slice(0, half).reduce((a, p) => a + p.revenue, 0);
  const delta = pctChange(recent, prior);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Monthly Revenue"
        description="Net revenue excluding cancelled & returned orders"
        action={
          <Segmented
            value={months}
            onChange={setMonths}
            options={[
              { label: "6M", value: 6 },
              { label: "12M", value: 12 },
            ]}
          />
        }
      />
      <div className="flex items-baseline gap-3 px-5 pt-3">
        <p className="text-2xl font-semibold tracking-tight text-fg">{fmt(total)}</p>
        <span className={cn("text-xs font-medium", delta >= 0 ? "text-success" : "text-danger")}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}% vs prior {half} mo
        </span>
      </div>
      <div className="h-72 px-2 pb-4 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.35} />
                <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="label" {...axisProps} dy={8} interval="preserveStartEnd" minTickGap={14} />
            <YAxis {...axisProps} width={56} tickFormatter={(v: number) => `₹${compactIndian(v)}`} />
            <Tooltip
              cursor={{ stroke: CHART.axis, strokeDasharray: "4 4" }}
              content={(p) => (
                <ChartTooltip
                  active={p.active}
                  payload={p.payload}
                  label={p.label}
                  formatter={(v) => fmt(v)}
                />
              )}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Revenue"
              stroke={CHART.accent}
              strokeWidth={2}
              fill="url(#revFill)"
              activeDot={{ r: 5, stroke: CHART.surface, strokeWidth: 2, fill: CHART.accent }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/* ---------------- Daily sales ---------------- */

export function DailySalesChart({ orders }: { orders: Order[] }) {
  const fmt = useCurrency();
  const [days, setDays] = useState(14);
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const data = useMemo(() => lastNDays(orders, days), [orders, days]);
  const total = data.reduce((a, p) => a + p[metric], 0);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Daily Sales"
        description={`Last ${days} days · ${metric === "revenue" ? fmt(total) : `${formatNumber(total)} orders`}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Segmented
              value={metric}
              onChange={setMetric}
              options={[
                { label: "Revenue", value: "revenue" },
                { label: "Orders", value: "orders" },
              ]}
            />
            <Segmented
              value={days}
              onChange={setDays}
              options={[
                { label: "7D", value: 7 },
                { label: "14D", value: 14 },
                { label: "30D", value: 30 },
              ]}
            />
          </div>
        }
      />
      <div className="h-64 px-2 pb-4 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 16, left: 4, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="label" {...axisProps} dy={8} interval="preserveStartEnd" minTickGap={18} />
            <YAxis
              {...axisProps}
              width={metric === "revenue" ? 56 : 32}
              allowDecimals={false}
              tickFormatter={(v: number) => (metric === "revenue" ? `₹${compactIndian(v)}` : String(v))}
            />
            <Tooltip
              cursor={{ fill: "var(--chart-cursor)" }}
              content={(p) => (
                <ChartTooltip
                  active={p.active}
                  payload={p.payload}
                  label={p.label}
                  formatter={(v) => (metric === "revenue" ? fmt(v) : formatNumber(v))}
                />
              )}
            />
            <Bar dataKey={metric} name={metric === "revenue" ? "Revenue" : "Orders"} fill={CHART.accent} radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/* ---------------- Orders overview (donut) ---------------- */

export function OrdersOverviewChart({ orders }: { orders: Order[] }) {
  const data = useMemo(() => {
    const c = statusCounts(orders);
    const inProgress = (c.Confirmed ?? 0) + (c.Processing ?? 0) + (c.Shipped ?? 0) + (c["Out for Delivery"] ?? 0);
    return [
      { name: "Delivered", value: c.Delivered ?? 0, fill: CHART.categorical[0] },
      { name: "In progress", value: inProgress, fill: CHART.categorical[1] },
      { name: "Pending", value: c.Pending ?? 0, fill: CHART.categorical[2] },
      { name: "Cancelled", value: c.Cancelled ?? 0, fill: CHART.categorical[3] },
      { name: "Returned", value: c.Returned ?? 0, fill: CHART.categorical[4] },
    ];
  }, [orders]);
  const total = data.reduce((a, d) => a + d.value, 0);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Orders Overview" description="Distribution by fulfilment state" />
      <div className="relative mx-auto h-56 w-full max-w-[260px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={(p) => <ChartTooltip active={p.active} payload={p.payload} formatter={(v) => `${formatNumber(v)} · ${total ? ((v / total) * 100).toFixed(1) : 0}%`} />} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="92%" paddingAngle={1} stroke={CHART.surface} strokeWidth={2} cornerRadius={4}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.fill} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-2xl font-semibold text-fg">{formatNumber(total)}</p>
          <p className="text-[11px] uppercase tracking-wider text-subtle">Total orders</p>
        </div>
      </div>
      <div className="px-5 pb-5 pt-2">
        <ul className="space-y-2">
          {data.map((d) => (
            <li key={d.name} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-muted">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.fill }} />
                {d.name}
              </span>
              <span className="tabular-nums text-fg">
                {formatNumber(d.value)} <span className="text-subtle">({total ? ((d.value / total) * 100).toFixed(0) : 0}%)</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/* ---------------- Category performance ---------------- */

export function CategoryPerformanceChart({ orders, products, categories }: { orders: Order[]; products: Product[]; categories: Category[] }) {
  const fmt = useCurrency();
  const [metric, setMetric] = useState<"revenue" | "units">("revenue");
  const data = useMemo(
    () => categoryPerformance(orders, products, categories).sort((a, b) => b[metric] - a[metric]),
    [orders, products, categories, metric],
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Category Performance"
        description="All-time sales by category"
        action={
          <Segmented
            value={metric}
            onChange={setMetric}
            options={[
              { label: "Revenue", value: "revenue" },
              { label: "Units", value: "units" },
            ]}
          />
        }
      />
      <div className="h-72 px-2 pb-4 pt-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, left: 8, bottom: 0 }} barCategoryGap="24%">
            <CartesianGrid stroke={CHART.grid} horizontal={false} />
            <XAxis type="number" {...axisProps} tickFormatter={(v: number) => (metric === "revenue" ? `₹${compactIndian(v)}` : String(v))} />
            <YAxis type="category" dataKey="name" {...axisProps} width={110} tick={{ fill: CHART.label, fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: "var(--chart-cursor)" }}
              content={(p) => (
                <ChartTooltip active={p.active} payload={p.payload} label={p.label} formatter={(v) => (metric === "revenue" ? fmt(v) : `${formatNumber(v)} units`)} />
              )}
            />
            <Bar
              dataKey={metric}
              name={metric === "revenue" ? "Revenue" : "Units"}
              fill={CHART.accent}
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
              label={{
                position: "right",
                fill: CHART.label,
                fontSize: 11,
                formatter: (v: unknown) => (metric === "revenue" ? `₹${compactIndian(Number(v))}` : String(v)),
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
