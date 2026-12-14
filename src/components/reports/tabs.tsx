"use client";

import {
  Ban,
  ChartLine,
  Download,
  IndianRupee,
  Layers,
  Package,
  Percent,
  Receipt,
  Repeat,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Truck,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Avatar,
  Button,
  Card,
  CardHeader,
  ChartTooltip,
  CHART,
  DataTable,
  Img,
  Skeleton,
  StatCard,
  StatusBadge,
  axisProps,
  type Column,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import {
  categoryPerformance,
  customerPerformance,
  inRange,
  isRevenueOrder,
  paymentBreakdown,
  productPerformance,
  timeSeries,
  units,
  type Granularity,
  type SeriesPoint,
} from "@/lib/analytics";
import { toast } from "@/store/ui";
import { ORDER_STATUSES, PAYMENT_METHODS, type Category, type Customer, type Order, type Product } from "@/types";
import { cn } from "@/utils/cn";
import { compactIndian, formatDate, formatNumber } from "@/utils/format";
import { downloadCSV } from "@/utils/helpers";

export interface ReportContext {
  from: Date;
  to: Date;
  granularity: Granularity;
  orders: Order[];
  allOrders: Order[];
  products: Product[];
  categories: Category[];
  customers: Customer[];
}

/* ---------------- Shared building blocks ---------------- */

function exportRows(name: string, rows: Record<string, unknown>[]) {
  if (downloadCSV(`tiptoe-${name}-${new Date().toISOString().slice(0, 10)}`, rows)) {
    toast.success("Export ready", `${rows.length} rows downloaded as CSV.`);
  } else {
    toast.warning("Nothing to export", "There is no data for the selected period.");
  }
}

function ExportButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" size="sm" onClick={onClick} icon={<Download className="h-3.5 w-3.5" />}>
      Export CSV
    </Button>
  );
}

function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{children}</div>;
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { label: string; value: T }[] }) {
  return (
    <div className="flex rounded-lg border border-line bg-bg/60 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn("cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors", value === o.value ? "bg-card-2 text-fg" : "text-subtle hover:text-fg")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SeriesChart({
  data,
  dataKey,
  name,
  money,
  kind = "bar",
}: {
  data: SeriesPoint[];
  dataKey: keyof SeriesPoint;
  name: string;
  money?: boolean;
  kind?: "bar" | "area";
}) {
  const fmt = useCurrency();
  const tick = (v: number) => (money ? `₹${compactIndian(v)}` : formatNumber(v));
  const tooltip = (
    <Tooltip
      cursor={kind === "bar" ? { fill: "var(--chart-cursor)" } : { stroke: CHART.axis, strokeDasharray: "4 4" }}
      content={(p) => <ChartTooltip active={p.active} payload={p.payload} label={p.label} formatter={(v) => (money ? fmt(v) : formatNumber(v))} />}
    />
  );
  return (
    <div className="h-72 px-2 pb-4 pt-4">
      <ResponsiveContainer width="100%" height="100%">
        {kind === "area" ? (
          <AreaChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id={`fill-${String(dataKey)}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.3} />
                <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="label" {...axisProps} dy={8} interval="preserveStartEnd" minTickGap={18} />
            <YAxis {...axisProps} width={58} tickFormatter={tick} />
            {tooltip}
            <Area type="monotone" dataKey={dataKey} name={name} stroke={CHART.accent} strokeWidth={2} fill={`url(#fill-${String(dataKey)})`} activeDot={{ r: 5, stroke: CHART.surface, strokeWidth: 2 }} />
          </AreaChart>
        ) : (
          <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 0 }} barCategoryGap="20%">
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="label" {...axisProps} dy={8} interval="preserveStartEnd" minTickGap={18} />
            <YAxis {...axisProps} width={money ? 58 : 36} allowDecimals={false} tickFormatter={tick} />
            {tooltip}
            <Bar dataKey={dataKey} name={name} fill={CHART.accent} radius={[4, 4, 0, 0]} maxBarSize={40} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function HBarChart({ data, money, name, height = 300 }: { data: { name: string; value: number }[]; money?: boolean; name: string; height?: number }) {
  const fmt = useCurrency();
  return (
    <div className="px-2 pb-4 pt-3" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 60, left: 8, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid stroke={CHART.grid} horizontal={false} />
          <XAxis type="number" {...axisProps} tickFormatter={(v: number) => (money ? `₹${compactIndian(v)}` : formatNumber(v))} />
          <YAxis type="category" dataKey="name" {...axisProps} width={130} tick={{ fill: CHART.label, fontSize: 11 }} />
          <Tooltip cursor={{ fill: "var(--chart-cursor)" }} content={(p) => <ChartTooltip active={p.active} payload={p.payload} label={p.label} formatter={(v) => (money ? fmt(v) : formatNumber(v))} />} />
          <Bar
            dataKey="value"
            name={name}
            fill={CHART.accent}
            radius={[0, 4, 4, 0]}
            maxBarSize={18}
            label={{ position: "right", fill: CHART.label, fontSize: 11, formatter: (v: unknown) => (money ? `₹${compactIndian(Number(v))}` : formatNumber(Number(v))) }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

const sum = (list: Order[], f: (o: Order) => number) => list.reduce((a, o) => a + f(o), 0);

/* ---------------- Sales ---------------- */

export function SalesReport({ orders, from, to, granularity }: ReportContext) {
  const fmt = useCurrency();
  const [metric, setMetric] = useState<"orders" | "units" | "gross">("orders");
  const series = useMemo(() => timeSeries(orders, from, to, granularity), [orders, from, to, granularity]);
  const valid = orders.filter(isRevenueOrder);
  const unitsSold = sum(valid, units);
  const gross = sum(valid, (o) => o.subtotal);
  const rows = series.map((p) => ({ id: p.key, ...p, net: p.gross - p.discount }));

  const columns: Column<(typeof rows)[number]>[] = [
    { key: "label", header: "Period", cell: (r) => <span className="font-medium">{r.label}</span>, sortValue: (r) => r.start },
    { key: "orders", header: "Orders", cell: (r) => formatNumber(r.orders), sortValue: (r) => r.orders, align: "right" },
    { key: "units", header: "Units", cell: (r) => formatNumber(r.units), sortValue: (r) => r.units, align: "right" },
    { key: "gross", header: "Gross sales", cell: (r) => fmt(r.gross), sortValue: (r) => r.gross, align: "right" },
    { key: "discount", header: "Discounts", cell: (r) => <span className="text-danger">−{fmt(r.discount)}</span>, sortValue: (r) => r.discount, align: "right" },
    { key: "net", header: "Net sales", cell: (r) => <span className="font-semibold">{fmt(r.net)}</span>, sortValue: (r) => r.net, align: "right" },
  ];

  return (
    <>
      <KpiGrid>
        <StatCard index={0} highlight label="Gross sales" value={fmt(gross)} icon={<IndianRupee />} hint="Before discounts & tax" />
        <StatCard index={1} label="Orders" value={formatNumber(orders.length)} icon={<ShoppingBag />} tone="info" hint={`${valid.length} fulfilled or active`} />
        <StatCard index={2} label="Units sold" value={formatNumber(unitsSold)} icon={<Package />} tone="violet" hint={`${valid.length ? (unitsSold / valid.length).toFixed(2) : 0} per order`} />
        <StatCard index={3} label="Avg. order value" value={fmt(valid.length ? sum(valid, (o) => o.total) / valid.length : 0)} icon={<ShoppingCart />} tone="success" hint="Incl. tax & shipping" />
      </KpiGrid>
      <Card className="mb-5">
        <CardHeader
          title="Sales trend"
          description={`Grouped by ${granularity}`}
          action={
            <Segmented
              value={metric}
              onChange={setMetric}
              options={[
                { label: "Orders", value: "orders" },
                { label: "Units", value: "units" },
                { label: "Gross", value: "gross" },
              ]}
            />
          }
        />
        <SeriesChart data={series} dataKey={metric} name={metric === "gross" ? "Gross sales" : metric === "units" ? "Units" : "Orders"} money={metric === "gross"} />
      </Card>
      <DataTable
        data={rows}
        columns={columns}
        initialSort={{ key: "label", dir: "desc" }}
        toolbar={
          <ExportButton
            onClick={() =>
              exportRows(
                "sales-report",
                rows.map((r) => ({ Period: r.label, Orders: r.orders, Units: r.units, "Gross Sales": r.gross, Discounts: r.discount, "Net Sales": r.net })),
              )
            }
          />
        }
        empty={{ title: "No sales in this period" }}
      />
    </>
  );
}

/* ---------------- Revenue ---------------- */

export function RevenueReport({ orders, allOrders, from, to, granularity }: ReportContext) {
  const fmt = useCurrency();
  const series = useMemo(() => timeSeries(orders, from, to, granularity), [orders, from, to, granularity]);
  const valid = orders.filter(isRevenueOrder);
  const net = sum(valid, (o) => o.total);
  const gross = sum(valid, (o) => o.subtotal);
  const discount = sum(valid, (o) => o.discount);
  const tax = sum(valid, (o) => o.tax);
  const shipping = sum(valid, (o) => o.shipping);
  const refunded = sum(orders.filter((o) => !isRevenueOrder(o) && o.paymentStatus === "Refunded"), (o) => o.total);

  // previous period comparison
  const span = to.getTime() - from.getTime();
  const prevFrom = new Date(from.getTime() - span - 1);
  const prevTo = new Date(from.getTime() - 1);
  const prevNet = sum(allOrders.filter((o) => isRevenueOrder(o) && inRange(o.createdAt, prevFrom, prevTo)), (o) => o.total);
  const delta = prevNet ? ((net - prevNet) / prevNet) * 100 : net ? 100 : 0;

  const payments = useMemo(() => paymentBreakdown(orders).map((p) => ({ name: p.method, value: p.revenue })), [orders]);
  const rows = series.map((p) => ({ id: p.key, ...p }));
  const composition = [
    { label: "Gross sales", value: gross, tone: "bg-accent" },
    { label: "Discounts", value: -discount, tone: "bg-danger" },
    { label: "Tax collected", value: tax, tone: "bg-info" },
    { label: "Shipping fees", value: shipping, tone: "bg-violet" },
  ];
  const compMax = Math.max(...composition.map((c) => Math.abs(c.value)), 1);

  const columns: Column<(typeof rows)[number]>[] = [
    { key: "label", header: "Period", cell: (r) => <span className="font-medium">{r.label}</span>, sortValue: (r) => r.start },
    { key: "gross", header: "Gross", cell: (r) => fmt(r.gross), sortValue: (r) => r.gross, align: "right" },
    { key: "discount", header: "Discount", cell: (r) => <span className="text-danger">−{fmt(r.discount)}</span>, sortValue: (r) => r.discount, align: "right" },
    { key: "tax", header: "Tax", cell: (r) => fmt(r.tax), sortValue: (r) => r.tax, align: "right" },
    { key: "shipping", header: "Shipping", cell: (r) => fmt(r.shipping), sortValue: (r) => r.shipping, align: "right" },
    { key: "revenue", header: "Net revenue", cell: (r) => <span className="font-semibold">{fmt(r.revenue)}</span>, sortValue: (r) => r.revenue, align: "right" },
  ];

  return (
    <>
      <KpiGrid>
        <StatCard index={0} highlight label="Net revenue" value={fmt(net)} icon={<IndianRupee />} delta={delta} hint="vs previous period" />
        <StatCard index={1} label="Discounts given" value={fmt(discount)} icon={<Tag />} tone="danger" hint={`${gross ? ((discount / gross) * 100).toFixed(1) : 0}% of gross`} />
        <StatCard index={2} label="Tax collected" value={fmt(tax)} icon={<Receipt />} tone="info" hint="GST @ 18%" />
        <StatCard index={3} label="Refunded" value={fmt(refunded)} icon={<RotateCcw />} tone="warning" hint="Cancelled & returned" />
      </KpiGrid>
      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Net revenue over time" description={`Grouped by ${granularity}`} icon={<ChartLine />} />
          <SeriesChart data={series} dataKey="revenue" name="Net revenue" money kind="area" />
        </Card>
        <Card>
          <CardHeader title="Revenue composition" description="How net revenue is built" />
          <ul className="space-y-4 p-5">
            {composition.map((c) => (
              <li key={c.label}>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">{c.label}</span>
                  <span className="font-medium tabular-nums text-fg">
                    {c.value < 0 ? "−" : ""}
                    {fmt(Math.abs(c.value))}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card-2">
                  <div className={cn("h-full rounded-full", c.tone)} style={{ width: `${(Math.abs(c.value) / compMax) * 100}%` }} />
                </div>
              </li>
            ))}
            <li className="flex justify-between border-t border-line pt-3 text-sm">
              <span className="font-medium text-fg">Net revenue</span>
              <span className="font-semibold tabular-nums text-accent">{fmt(net)}</span>
            </li>
          </ul>
        </Card>
      </div>
      <Card className="mb-5">
        <CardHeader title="Revenue by payment method" description="Net revenue per method" icon={<Truck />} />
        <HBarChart data={payments} money name="Revenue" height={240} />
      </Card>
      <DataTable
        data={rows}
        columns={columns}
        initialSort={{ key: "label", dir: "desc" }}
        toolbar={
          <ExportButton
            onClick={() =>
              exportRows(
                "revenue-report",
                rows.map((r) => ({ Period: r.label, Gross: r.gross, Discount: r.discount, Tax: r.tax, Shipping: r.shipping, "Net Revenue": r.revenue })),
              )
            }
          />
        }
        empty={{ title: "No revenue in this period" }}
      />
    </>
  );
}

/* ---------------- Products ---------------- */

export function ProductReport({ orders, products, categories }: ReportContext) {
  const fmt = useCurrency();
  const perf = useMemo(() => productPerformance(orders, products), [orders, products]);
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const sold = new Set(perf.map((p) => p.id));
  const rows = useMemo(() => {
    const zero = products.filter((p) => !sold.has(p.id)).map((p) => ({ id: p.id, name: p.name, revenue: 0, units: 0, orders: 0, product: p }));
    return [...perf, ...zero];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perf, products]);
  const totalRev = perf.reduce((a, r) => a + r.revenue, 0);
  const top = perf[0];

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "name",
      header: "Product",
      sortValue: (r) => r.name,
      cell: (r) => (
        <Link href={`/products/${r.id}`} className="flex items-center gap-3 hover:text-accent">
          <Img src={r.product?.thumbnail} alt={r.name} className="h-10 w-10 rounded-lg" />
          <span>
            <span className="block font-medium">{r.name}</span>
            <span className="block text-xs text-subtle">{r.product?.sku}</span>
          </span>
        </Link>
      ),
    },
    { key: "category", header: "Category", cell: (r) => <span className="text-muted">{catName.get(r.product?.categoryId ?? "") ?? "—"}</span>, sortValue: (r) => catName.get(r.product?.categoryId ?? "") ?? "" },
    { key: "units", header: "Units", cell: (r) => formatNumber(r.units), sortValue: (r) => r.units, align: "right" },
    { key: "orders", header: "Orders", cell: (r) => formatNumber(r.orders), sortValue: (r) => r.orders, align: "right" },
    { key: "avg", header: "Avg. price", cell: (r) => (r.units ? fmt(r.revenue / r.units) : "—"), sortValue: (r) => (r.units ? r.revenue / r.units : 0), align: "right" },
    { key: "revenue", header: "Revenue", cell: (r) => <span className="font-semibold">{fmt(r.revenue)}</span>, sortValue: (r) => r.revenue, align: "right" },
    { key: "share", header: "Share", cell: (r) => <span className="text-muted">{totalRev ? ((r.revenue / totalRev) * 100).toFixed(1) : 0}%</span>, sortValue: (r) => r.revenue, align: "right" },
    { key: "stock", header: "Stock", cell: (r) => formatNumber(r.product?.stock ?? 0), sortValue: (r) => r.product?.stock ?? 0, align: "right" },
  ];

  return (
    <>
      <KpiGrid>
        <StatCard index={0} highlight label="Products sold" value={formatNumber(perf.length)} icon={<Package />} hint={`of ${products.length} in catalog`} />
        <StatCard index={1} label="Units sold" value={formatNumber(perf.reduce((a, r) => a + r.units, 0))} icon={<ShoppingCart />} tone="info" />
        <StatCard index={2} label="Top product" value={<span className="text-lg">{top?.name ?? "—"}</span>} icon={<ChartLine />} tone="violet" hint={top ? fmt(top.revenue) : undefined} />
        <StatCard index={3} label="No sales" value={formatNumber(products.length - perf.length)} icon={<Ban />} tone="warning" hint="Products without orders" />
      </KpiGrid>
      <Card className="mb-5">
        <CardHeader title="Top 10 products by revenue" description="Net of cancelled & returned orders" />
        <HBarChart data={perf.slice(0, 10).map((p) => ({ name: p.name, value: p.revenue }))} money name="Revenue" height={360} />
      </Card>
      <DataTable
        data={rows}
        columns={columns}
        searchText={(r) => `${r.name} ${r.product?.sku ?? ""}`}
        searchPlaceholder="Search products…"
        filters={[
          {
            key: "category",
            label: "categories",
            options: categories.map((c) => ({ label: c.name, value: c.id })),
            predicate: (r, v) => r.product?.categoryId === v,
          },
        ]}
        initialSort={{ key: "revenue", dir: "desc" }}
        toolbar={
          <ExportButton
            onClick={() =>
              exportRows(
                "product-performance",
                rows.map((r) => ({
                  Product: r.name,
                  SKU: r.product?.sku ?? "",
                  Category: catName.get(r.product?.categoryId ?? "") ?? "",
                  Units: r.units,
                  Orders: r.orders,
                  Revenue: r.revenue,
                  Stock: r.product?.stock ?? 0,
                })),
              )
            }
          />
        }
      />
    </>
  );
}

/* ---------------- Categories ---------------- */

export function CategoryReport({ orders, products, categories }: ReportContext) {
  const fmt = useCurrency();
  const rows = useMemo(() => categoryPerformance(orders, products, categories), [orders, products, categories]);
  const total = rows.reduce((a, r) => a + r.revenue, 0);
  const productCount = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => m.set(p.categoryId, (m.get(p.categoryId) ?? 0) + 1));
    return m;
  }, [products]);
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "name",
      header: "Category",
      sortValue: (r) => r.name,
      cell: (r) => (
        <span className="flex items-center gap-3">
          <Img src={catById.get(r.id)?.image} alt={r.name} className="h-10 w-10 rounded-lg" />
          <span className="font-medium">{r.name}</span>
        </span>
      ),
    },
    { key: "products", header: "Products", cell: (r) => formatNumber(productCount.get(r.id) ?? 0), sortValue: (r) => productCount.get(r.id) ?? 0, align: "right" },
    { key: "orders", header: "Orders", cell: (r) => formatNumber(r.orders), sortValue: (r) => r.orders, align: "right" },
    { key: "units", header: "Units", cell: (r) => formatNumber(r.units), sortValue: (r) => r.units, align: "right" },
    { key: "revenue", header: "Revenue", cell: (r) => <span className="font-semibold">{fmt(r.revenue)}</span>, sortValue: (r) => r.revenue, align: "right" },
    {
      key: "share",
      header: "Share",
      sortValue: (r) => r.revenue,
      align: "right",
      cell: (r) => {
        const s = total ? (r.revenue / total) * 100 : 0;
        return (
          <span className="flex items-center justify-end gap-2">
            <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-card-2 sm:block">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${s}%` }} />
            </span>
            <span className="w-12 text-muted">{s.toFixed(1)}%</span>
          </span>
        );
      },
    },
  ];

  const best = rows[0];
  return (
    <>
      <KpiGrid>
        <StatCard index={0} highlight label="Category revenue" value={fmt(total)} icon={<IndianRupee />} hint="Sum of line items" />
        <StatCard index={1} label="Top category" value={<span className="text-lg">{best?.name ?? "—"}</span>} icon={<Layers />} tone="violet" hint={best && total ? `${((best.revenue / total) * 100).toFixed(1)}% share` : undefined} />
        <StatCard index={2} label="Active categories" value={formatNumber(rows.filter((r) => r.revenue > 0).length)} icon={<Tag />} tone="info" hint={`of ${categories.length}`} />
        <StatCard index={3} label="Units sold" value={formatNumber(rows.reduce((a, r) => a + r.units, 0))} icon={<Package />} tone="success" />
      </KpiGrid>
      <Card className="mb-5">
        <CardHeader title="Revenue by category" />
        <HBarChart data={rows.map((r) => ({ name: r.name, value: r.revenue }))} money name="Revenue" height={340} />
      </Card>
      <DataTable
        data={rows}
        columns={columns}
        initialSort={{ key: "revenue", dir: "desc" }}
        toolbar={
          <ExportButton
            onClick={() =>
              exportRows(
                "category-performance",
                rows.map((r) => ({ Category: r.name, Products: productCount.get(r.id) ?? 0, Orders: r.orders, Units: r.units, Revenue: r.revenue, "Share %": total ? ((r.revenue / total) * 100).toFixed(2) : 0 })),
              )
            }
          />
        }
      />
    </>
  );
}

/* ---------------- Customers ---------------- */

export function CustomerReport({ orders, customers, from, to, granularity }: ReportContext) {
  const fmt = useCurrency();
  const perf = useMemo(() => customerPerformance(orders, customers).filter((c) => c.orders > 0), [orders, customers]);
  const newCustomers = useMemo(() => customers.filter((c) => inRange(c.createdAt, from, to)), [customers, from, to]);
  const signupSeries = useMemo(() => {
    // Reuse the order bucketing by mapping signups to pseudo-orders.
    const pseudo = newCustomers.map((c) => ({ createdAt: c.createdAt, status: "Pending", items: [], total: 0 }) as unknown as Order);
    return timeSeries(pseudo, from, to, granularity);
  }, [newCustomers, from, to, granularity]);
  const repeat = perf.filter((c) => c.orders > 1).length;
  const spent = perf.reduce((a, c) => a + c.spent, 0);
  const rows = perf.map((c) => ({ id: c.customer.id, ...c, aov: c.orders ? c.spent / c.orders : 0 }));

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "name",
      header: "Customer",
      sortValue: (r) => r.customer.name,
      cell: (r) => (
        <Link href={`/customers/${r.id}`} className="flex items-center gap-3 hover:text-accent">
          <Avatar name={r.customer.name} size={32} />
          <span>
            <span className="block font-medium">{r.customer.name}</span>
            <span className="block text-xs text-subtle">{r.customer.email}</span>
          </span>
        </Link>
      ),
    },
    { key: "city", header: "City", cell: (r) => <span className="text-muted">{r.customer.address.city}</span>, sortValue: (r) => r.customer.address.city },
    { key: "orders", header: "Orders", cell: (r) => formatNumber(r.orders), sortValue: (r) => r.orders, align: "right" },
    { key: "aov", header: "AOV", cell: (r) => fmt(r.aov), sortValue: (r) => r.aov, align: "right" },
    { key: "spent", header: "Spent", cell: (r) => <span className="font-semibold">{fmt(r.spent)}</span>, sortValue: (r) => r.spent, align: "right" },
    { key: "last", header: "Last order", cell: (r) => <span className="text-muted">{r.lastOrder ? formatDate(r.lastOrder) : "—"}</span>, sortValue: (r) => r.lastOrder ?? "" },
  ];

  return (
    <>
      <KpiGrid>
        <StatCard index={0} highlight label="Buying customers" value={formatNumber(perf.length)} icon={<Users />} hint="Placed ≥1 order in period" />
        <StatCard index={1} label="New signups" value={formatNumber(newCustomers.length)} icon={<UserPlus />} tone="info" />
        <StatCard index={2} label="Repeat rate" value={`${perf.length ? ((repeat / perf.length) * 100).toFixed(1) : 0}%`} icon={<Repeat />} tone="violet" hint={`${repeat} repeat buyers`} />
        <StatCard index={3} label="Avg. spend / customer" value={fmt(perf.length ? spent / perf.length : 0)} icon={<IndianRupee />} tone="success" />
      </KpiGrid>
      <Card className="mb-5">
        <CardHeader title="New customer signups" description={`Grouped by ${granularity}`} />
        <SeriesChart data={signupSeries} dataKey="orders" name="Signups" />
      </Card>
      <DataTable
        data={rows}
        columns={columns}
        searchText={(r) => `${r.customer.name} ${r.customer.email} ${r.customer.address.city}`}
        searchPlaceholder="Search customers…"
        initialSort={{ key: "spent", dir: "desc" }}
        toolbar={
          <ExportButton
            onClick={() =>
              exportRows(
                "customer-report",
                rows.map((r) => ({ Customer: r.customer.name, Email: r.customer.email, City: r.customer.address.city, Orders: r.orders, "Avg Order Value": Math.round(r.aov), Spent: r.spent, "Last Order": r.lastOrder ? formatDate(r.lastOrder) : "" })),
              )
            }
          />
        }
        empty={{ title: "No buying customers in this period" }}
      />
    </>
  );
}

/* ---------------- Orders ---------------- */

export function OrderReport({ orders }: ReportContext) {
  const fmt = useCurrency();
  const counts = useMemo(() => ORDER_STATUSES.map((s) => ({ name: s, value: orders.filter((o) => o.status === s).length })), [orders]);
  const valid = orders.filter(isRevenueOrder);
  const cancelled = orders.filter((o) => o.status === "Cancelled").length;
  const returned = orders.filter((o) => o.status === "Returned").length;
  const pct = (n: number) => (orders.length ? ((n / orders.length) * 100).toFixed(1) : "0.0");
  const rows = orders;

  const columns: Column<Order>[] = [
    { key: "number", header: "Order", sortValue: (o) => o.number, cell: (o) => <Link href={`/orders/${o.id}`} className="font-medium hover:text-accent">{o.number}</Link> },
    { key: "date", header: "Date", sortValue: (o) => o.createdAt, cell: (o) => <span className="text-muted">{formatDate(o.createdAt)}</span> },
    { key: "customer", header: "Customer", sortValue: (o) => o.customerName, cell: (o) => o.customerName },
    { key: "items", header: "Units", sortValue: (o) => units(o), cell: (o) => units(o), align: "right" },
    { key: "total", header: "Total", sortValue: (o) => o.total, cell: (o) => <span className="font-semibold">{fmt(o.total)}</span>, align: "right" },
    { key: "payment", header: "Payment", sortValue: (o) => o.paymentMethod, cell: (o) => <span className="text-muted">{o.paymentMethod}</span> },
    { key: "pstatus", header: "Pay status", sortValue: (o) => o.paymentStatus, cell: (o) => <StatusBadge status={o.paymentStatus} /> },
    { key: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => <StatusBadge status={o.status} /> },
  ];

  return (
    <>
      <KpiGrid>
        <StatCard index={0} highlight label="Total orders" value={formatNumber(orders.length)} icon={<ShoppingBag />} hint={`${valid.length} active / fulfilled`} />
        <StatCard index={1} label="Avg. order value" value={fmt(valid.length ? sum(valid, (o) => o.total) / valid.length : 0)} icon={<IndianRupee />} tone="success" />
        <StatCard index={2} label="Cancellation rate" value={`${pct(cancelled)}%`} icon={<Ban />} tone="danger" hint={`${cancelled} cancelled`} />
        <StatCard index={3} label="Return rate" value={`${pct(returned)}%`} icon={<Percent />} tone="warning" hint={`${returned} returned`} />
      </KpiGrid>
      <Card className="mb-5">
        <CardHeader title="Orders by status" description="Count of orders in each fulfilment state" />
        <HBarChart data={counts} name="Orders" height={320} />
      </Card>
      <DataTable
        data={rows}
        columns={columns}
        searchText={(o) => `${o.number} ${o.customerName} ${o.customerEmail}`}
        searchPlaceholder="Search orders…"
        filters={[
          { key: "status", label: "statuses", options: ORDER_STATUSES.map((s) => ({ label: s, value: s })), predicate: (o, v) => o.status === v },
          { key: "payment", label: "payments", options: PAYMENT_METHODS.map((m) => ({ label: m, value: m })), predicate: (o, v) => o.paymentMethod === v },
        ]}
        initialSort={{ key: "date", dir: "desc" }}
        toolbar={
          <ExportButton
            onClick={() =>
              exportRows(
                "order-report",
                rows.map((o) => ({
                  Order: o.number,
                  Date: formatDate(o.createdAt),
                  Customer: o.customerName,
                  Email: o.customerEmail,
                  Units: units(o),
                  Subtotal: o.subtotal,
                  Discount: o.discount,
                  Tax: o.tax,
                  Shipping: o.shipping,
                  Total: o.total,
                  "Payment Method": o.paymentMethod,
                  "Payment Status": o.paymentStatus,
                  Status: o.status,
                })),
              )
            }
          />
        }
        empty={{ title: "No orders in this period" }}
      />
    </>
  );
}
