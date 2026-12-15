"use client";

import { ArrowRight, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { CHANNEL_OPTIONS, DEFAULT_CHANNEL } from "@/components/reports/ProfitReport";
import { ButtonLink, Card, CardHeader, Img, Select } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { productProfit, saleLines, summarizeProfit } from "@/lib/analytics";
import type { Order, Product } from "@/types";
import { cn } from "@/utils/cn";
import { formatNumber } from "@/utils/format";

const PERIODS = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "7D", days: 7 },
  { value: "30d", label: "30D", days: 30 },
  { value: "90d", label: "90D", days: 90 },
  { value: "12m", label: "12M", days: 365 },
  { value: "all", label: "All", days: 0 },
] as const;
type Period = (typeof PERIODS)[number]["value"];

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? "" : "s"}`;

/** Start of the period (local midnight). Module-level: reads the clock, which render must not do. */
function periodStart(period: Period) {
  const days = PERIODS.find((p) => p.value === period)?.days ?? 0;
  if (!days) return 0;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d.getTime();
}

/** Dashboard panel: total sales and profit, filterable by period, product and channel. */
export function ProfitPanel({ orders, products }: { orders: Order[]; products: Product[] }) {
  const fmt = useCurrency();
  const [period, setPeriod] = useState<Period>("30d");
  const [productId, setProductId] = useState("");
  const [channel, setChannel] = useState<string>(DEFAULT_CHANNEL); // phase 1: was useState("") (all channels)

  const allLines = useMemo(() => saleLines(orders), [orders]);
  const lines = useMemo(() => {
    const from = periodStart(period);
    return allLines.filter((l) => +new Date(l.createdAt) >= from && (!productId || l.productId === productId) && (!channel || l.channel === channel));
  }, [allLines, period, productId, channel]);
  const total = useMemo(() => summarizeProfit(lines), [lines]);
  const rows = useMemo(() => productProfit(lines, products).slice(0, 6), [lines, products]);
  const productOptions = useMemo(() => [...products].sort((a, b) => a.name.localeCompare(b.name)), [products]);

  const stats = [
    { label: "Sales", value: fmt(total.sales), hint: `${plural(total.orders, "bill")} · incl. GST` },
    { label: "Original cost", value: fmt(total.cost), hint: `${plural(total.units, "pair")} sold` },
    { label: "Profit", value: fmt(total.profit), hint: "Before GST", tone: total.profit < 0 ? "text-danger" : "text-success" },
    { label: "Margin", value: `${total.margin.toFixed(1)}%`, hint: "Profit ÷ sales before GST" },
  ];

  return (
    <Card>
      <CardHeader
        icon={<TrendingUp />}
        title="Sales & profit"
        description="Profit = selling price after discounts, before GST, minus the original price."
        action={
          <ButtonLink href="/reports?tab=profit" variant="ghost" size="sm">
            Full report <ArrowRight className="h-3.5 w-3.5" />
          </ButtonLink>
        }
      />
      <div className="flex flex-col gap-3 px-5 pb-4 lg:flex-row lg:items-center">
        <div className="flex w-fit max-w-full overflow-x-auto rounded-xl border border-line bg-bg/60 p-1" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(p.value)}
              aria-pressed={period === p.value}
              className={cn("cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors", period === p.value ? "bg-accent text-accent-fg" : "text-muted hover:text-fg")}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 lg:ml-auto lg:max-w-md">
          <Select aria-label="Product" value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="All products" options={productOptions.map((p) => ({ label: p.name, value: p.id }))} />
          <Select aria-label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)} options={CHANNEL_OPTIONS} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px border-y border-line bg-line lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 bg-card px-5 py-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-subtle">{s.label}</p>
            <p className={cn("mt-1 truncate text-xl font-semibold tabular-nums text-fg", s.tone)}>{s.value}</p>
            <p className="mt-0.5 truncate text-xs text-subtle">{s.hint}</p>
          </div>
        ))}
      </div>

      {rows.length ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-subtle">
              <th className="px-5 py-2.5 text-left font-semibold">Product</th>
              <th className="px-3 py-2.5 text-right font-semibold">Pairs</th>
              <th className="hidden px-3 py-2.5 text-right font-semibold sm:table-cell">Sales</th>
              <th className="hidden px-3 py-2.5 text-right font-semibold xl:table-cell">Cost</th>
              <th className="px-3 py-2.5 text-right font-semibold">Profit</th>
              <th className="px-5 py-2.5 text-right font-semibold">Margin</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line/60">
                <td className="max-w-0 px-5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Img src={r.product?.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded-lg border border-line" />
                    <span className="truncate font-medium text-fg">{r.name}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-muted">{formatNumber(r.units)}</td>
                <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums sm:table-cell">{fmt(r.sales)}</td>
                <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muted xl:table-cell">{fmt(r.cost)}</td>
                <td className={cn("whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums", r.profit < 0 ? "text-danger" : "text-success")}>{fmt(r.profit)}</td>
                <td className="px-5 py-2.5 text-right tabular-nums text-muted">{r.margin.toFixed(0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="px-5 py-10 text-center text-sm text-muted">No sales match these filters.</p>
      )}
    </Card>
  );
}
