"use client";

import { Download, IndianRupee, Package, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, CardHeader, ChartTooltip, CHART, DataTable, Img, Select, StatCard, axisProps, type Column } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { productProfit, profitSeries, saleLines, summarizeProfit, type ProductProfitRow } from "@/lib/analytics";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
import { compactIndian, formatNumber } from "@/utils/format";
import { downloadCSV } from "@/utils/helpers";
import type { ReportContext } from "./tabs";

/** Fixed categorical order: series 1 = sales, series 2 = profit (never cycled). */
const SALES_COLOR = CHART.categorical[0];
const PROFIT_COLOR = CHART.categorical[2];

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? "" : "s"}`;

/** Phase 1: sales & profit default to in-store (POS) sales. */
export const DEFAULT_CHANNEL = "pos";

export const CHANNEL_OPTIONS = [
  // { value: "", label: "All channels" }, // phase 1: In-store only
  { value: "pos", label: "In-store (POS)" },
  // { value: "online", label: "Online" }, // phase 1: Online Orders is hidden
];

export function ProfitReport({ orders, from, to, granularity, products, categories }: ReportContext) {
  const fmt = useCurrency();
  const [productId, setProductId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [channel] = useState<string>(DEFAULT_CHANNEL); // phase 1: was [channel, setChannel] = useState("") (all channels); the Channel dropdown is hidden

  const categoryOf = useMemo(() => new Map(products.map((p) => [p.id, p.categoryId])), [products]);
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const productOptions = useMemo(
    () => products.filter((p) => !categoryId || p.categoryId === categoryId).sort((a, b) => a.name.localeCompare(b.name)),
    [products, categoryId],
  );

  const lines = useMemo(
    () =>
      saleLines(orders).filter(
        (l) => (!productId || l.productId === productId) && (!categoryId || categoryOf.get(l.productId) === categoryId) && (!channel || l.channel === channel),
      ),
    [orders, productId, categoryId, channel, categoryOf],
  );
  const total = useMemo(() => summarizeProfit(lines), [lines]);
  const series = useMemo(() => profitSeries(lines, from, to, granularity), [lines, from, to, granularity]);
  const rows = useMemo(() => productProfit(lines, products), [lines, products]);

  const columns: Column<ProductProfitRow>[] = [
    {
      key: "name",
      header: "Product",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex min-w-48 items-center gap-2.5">
          <Img src={r.product?.thumbnail} alt="" className="h-9 w-9 shrink-0 rounded-lg border border-line" />
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{r.name}</p>
            <p className="truncate font-mono text-[11px] text-subtle">{r.product?.sku ?? "Removed product"}</p>
          </div>
        </div>
      ),
    },
    { key: "category", header: "Category", hideBelow: "2xl", sortValue: (r) => categoryName.get(r.product?.categoryId ?? "") ?? "", cell: (r) => <span className="text-muted">{categoryName.get(r.product?.categoryId ?? "") ?? "—"}</span> },
    { key: "units", header: "Pairs", align: "right", sortValue: (r) => r.units, cell: (r) => <span className="tabular-nums">{formatNumber(r.units)}</span> },
    { key: "sales", header: "Sales", align: "right", sortValue: (r) => r.sales, cell: (r) => <span className="whitespace-nowrap tabular-nums">{fmt(r.sales)}</span> },
    // Was: { key: "net", header: "Before GST", align: "right", hideBelow: "2xl", … } placed before Original cost (hidden on laptops).
    { key: "cost", header: "Original cost", align: "right", sortValue: (r) => r.cost, cell: (r) => <span className="whitespace-nowrap tabular-nums text-muted">{fmt(r.cost)}</span> },
    /* Net sales (after discounts, before GST), always shown, right before Profit: Profit = Net sales − Original cost. */
    { key: "net", header: "Net sales", align: "right", sortValue: (r) => r.net, cell: (r) => <span className="whitespace-nowrap font-medium tabular-nums text-fg">{fmt(r.net)}</span> },
    {
      key: "profit",
      header: "Profit",
      align: "right",
      sortValue: (r) => r.profit,
      cell: (r) => <span className={cn("whitespace-nowrap font-semibold tabular-nums", r.profit < 0 ? "text-danger" : "text-success")}>{fmt(r.profit)}</span>,
    },
    { key: "margin", header: "Margin", align: "right", sortValue: (r) => r.margin, cell: (r) => <span className="tabular-nums">{r.margin.toFixed(1)}%</span> },
  ];

  const exportCsv = () => {
    const ok = downloadCSV(
      `tiptoe-profit-${new Date().toISOString().slice(0, 10)}`,
      rows.map((r) => ({
        Product: r.name,
        SKU: r.product?.sku ?? "",
        Category: categoryName.get(r.product?.categoryId ?? "") ?? "",
        Pairs: r.units,
        "Sales (incl. GST)": Math.round(r.sales),
        // "Sales before GST": Math.round(r.net), // was before Original Cost
        "Original Cost": Math.round(r.cost),
        "Net Sales (before GST)": Math.round(r.net),
        Profit: Math.round(r.profit),
        "Margin %": Number(r.margin.toFixed(1)),
      })),
    );
    if (ok) toast.success("Export ready", `${rows.length} products exported to CSV.`);
    else toast.warning("Nothing to export", "No sales match these filters.");
  };

  const selected = productId ? products.find((p) => p.id === productId) : undefined;

  return (
    <>
      <div className="mb-5 grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-2" /* phase 1: was sm:grid-cols-3 (with Channel) */>
        <Select aria-label="Category" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setProductId(""); }} placeholder="All categories" options={categories.map((c) => ({ label: c.name, value: c.id }))} />
        <Select aria-label="Product" value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="All products" options={productOptions.map((p) => ({ label: `${p.name} · ${p.sku}`, value: p.id }))} />
        {/* Phase 1: In-store (POS) is the only channel, so a one-choice dropdown is hidden.
        <Select aria-label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)} options={CHANNEL_OPTIONS} />
        */}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Total sales" value={fmt(total.sales)} icon={<IndianRupee />} tone="info" hint={`${plural(total.orders, "bill")} · ${plural(total.units, "pair")} · incl. GST`} />
        <StatCard index={1} label="Original cost" value={fmt(total.cost)} icon={<Wallet />} tone="violet" hint="What the pairs sold cost you" />
        <StatCard index={2} highlight label="Profit" value={fmt(total.profit)} icon={<PiggyBank />} hint={`${total.margin.toFixed(1)}% margin · before GST`} />
        <StatCard index={3} label="Profit per pair" value={fmt(total.units ? total.profit / total.units : 0)} icon={<Package />} tone="success" hint={selected ? selected.name : "Average across products"} />
      </div>

      <Card className="mb-5">
        <CardHeader icon={<TrendingUp />} title="Sales vs profit" description={`Sales before GST and profit, grouped by ${granularity}`} />
        <div className="flex flex-wrap items-center gap-4 px-5 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SALES_COLOR }} /> Sales before GST
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PROFIT_COLOR }} /> Profit
          </span>
        </div>
        <div className="h-72 px-2 pb-4 pt-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 8, right: 16, left: 4, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
              <YAxis {...axisProps} width={56} tickFormatter={(v: number) => `₹${compactIndian(v)}`} />
              <ReferenceLine y={0} stroke={CHART.axis} />
              <Tooltip cursor={{ fill: "var(--chart-cursor)" }} content={(p) => <ChartTooltip active={p.active} payload={p.payload} label={p.label} formatter={(v) => fmt(v)} />} />
              <Bar dataKey="net" name="Sales before GST" fill={SALES_COLOR} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="profit" name="Profit" fill={PROFIT_COLOR} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <DataTable
        data={rows}
        columns={columns}
        searchText={(r) => `${r.name} ${r.product?.sku ?? ""}`}
        searchPlaceholder="Search product or SKU…"
        initialSort={{ key: "profit", dir: "desc" }}
        toolbar={
          <Button variant="secondary" size="sm" onClick={exportCsv} icon={<Download className="h-3.5 w-3.5" />}>
            Export CSV
          </Button>
        }
        empty={{ title: "No sales match these filters", description: "Try another period, product or channel." }}
      />
      <p className="mt-3 text-xs text-subtle">
        Profit = what each product sold for after discounts, before GST and shipping, minus its original price. Cancelled and returned orders are left out.
      </p>
    </>
  );
}
