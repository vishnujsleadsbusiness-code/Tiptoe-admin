import type { Category, Customer, Order, OrderStatus, Product } from "@/types";

const DAY = 86_400_000;

export const isRevenueOrder = (o: Order) => o.status !== "Cancelled" && o.status !== "Returned";

export function startOfDay(d: Date | number) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfDay(d: Date | number) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function inRange(iso: string, from: Date, to: Date) {
  const t = new Date(iso).getTime();
  return t >= from.getTime() && t <= to.getTime();
}

export function pctChange(current: number, previous: number) {
  if (!previous) return current ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

export function units(o: Order) {
  return o.items.reduce((a, it) => a + it.quantity, 0);
}

/* ---------------- Time series ---------------- */

export type Granularity = "day" | "week" | "month";

export interface SeriesPoint {
  key: string;
  label: string;
  start: number;
  revenue: number;
  orders: number;
  units: number;
  discount: number;
  tax: number;
  shipping: number;
  gross: number;
}

export function pickGranularity(from: Date, to: Date): Granularity {
  const days = (to.getTime() - from.getTime()) / DAY;
  if (days <= 31) return "day";
  if (days <= 120) return "week";
  return "month";
}

function bucketStart(t: number, g: Granularity) {
  const d = startOfDay(t);
  if (g === "week") {
    const day = (d.getDay() + 6) % 7; // Monday start
    d.setDate(d.getDate() - day);
  } else if (g === "month") {
    d.setDate(1);
  }
  return d;
}

function nextBucket(d: Date, g: Granularity) {
  const n = new Date(d);
  if (g === "day") n.setDate(n.getDate() + 1);
  else if (g === "week") n.setDate(n.getDate() + 7);
  else n.setMonth(n.getMonth() + 1);
  return n;
}

function bucketLabel(d: Date, g: Granularity) {
  if (g === "month") return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

/** Buckets orders into a continuous series (empty buckets included). Revenue excludes cancelled/returned. */
export function timeSeries(orders: Order[], from: Date, to: Date, g: Granularity = pickGranularity(from, to)): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const index = new Map<number, SeriesPoint>();
  for (let d = bucketStart(from.getTime(), g); d.getTime() <= to.getTime(); d = nextBucket(d, g)) {
    const p: SeriesPoint = { key: d.toISOString(), label: bucketLabel(d, g), start: d.getTime(), revenue: 0, orders: 0, units: 0, discount: 0, tax: 0, shipping: 0, gross: 0 };
    points.push(p);
    index.set(d.getTime(), p);
  }
  for (const o of orders) {
    const t = new Date(o.createdAt).getTime();
    if (t < from.getTime() || t > to.getTime()) continue;
    const p = index.get(bucketStart(t, g).getTime());
    if (!p) continue;
    p.orders += 1;
    if (isRevenueOrder(o)) {
      p.revenue += o.total;
      p.units += units(o);
      p.discount += o.discount;
      p.tax += o.tax;
      p.shipping += o.shipping;
      p.gross += o.subtotal;
    }
  }
  return points;
}

export function lastNMonths(orders: Order[], n = 12) {
  const to = endOfDay(Date.now());
  const from = new Date(to);
  from.setMonth(from.getMonth() - (n - 1));
  from.setDate(1);
  from.setHours(0, 0, 0, 0);
  return timeSeries(orders, from, to, "month");
}

export function lastNDays(orders: Order[], n = 14) {
  const to = endOfDay(Date.now());
  const from = startOfDay(Date.now() - (n - 1) * DAY);
  return timeSeries(orders, from, to, "day");
}

/* ---------------- Breakdowns ---------------- */

export function statusCounts(orders: Order[]) {
  const counts = {} as Record<OrderStatus, number>;
  for (const o of orders) counts[o.status] = (counts[o.status] ?? 0) + 1;
  return counts;
}

export interface PerfRow {
  id: string;
  name: string;
  revenue: number;
  units: number;
  orders: number;
}

export function productPerformance(orders: Order[], products: Product[]): (PerfRow & { product?: Product })[] {
  const map = new Map<string, PerfRow>();
  for (const o of orders) {
    if (!isRevenueOrder(o)) continue;
    const seen = new Set<string>();
    for (const it of o.items) {
      const r = map.get(it.productId) ?? { id: it.productId, name: it.name, revenue: 0, units: 0, orders: 0 };
      r.revenue += it.price * it.quantity;
      r.units += it.quantity;
      if (!seen.has(it.productId)) r.orders += 1;
      seen.add(it.productId);
      map.set(it.productId, r);
    }
  }
  const byId = new Map(products.map((p) => [p.id, p]));
  return [...map.values()]
    .map((r) => ({ ...r, product: byId.get(r.id), name: byId.get(r.id)?.name ?? r.name }))
    .sort((a, b) => b.revenue - a.revenue);
}

export function categoryPerformance(orders: Order[], products: Product[], categories: Category[]): PerfRow[] {
  const productCat = new Map(products.map((p) => [p.id, p.categoryId]));
  const map = new Map<string, PerfRow>(categories.map((c) => [c.id, { id: c.id, name: c.name, revenue: 0, units: 0, orders: 0 }]));
  for (const o of orders) {
    if (!isRevenueOrder(o)) continue;
    const seen = new Set<string>();
    for (const it of o.items) {
      const cid = productCat.get(it.productId);
      if (!cid) continue;
      const r = map.get(cid);
      if (!r) continue;
      r.revenue += it.price * it.quantity;
      r.units += it.quantity;
      if (!seen.has(cid)) r.orders += 1;
      seen.add(cid);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

export interface CustomerPerf {
  customer: Customer;
  orders: number;
  spent: number;
  lastOrder?: string;
}

export function customerPerformance(orders: Order[], customers: Customer[]): CustomerPerf[] {
  const map = new Map<string, CustomerPerf>(customers.map((c) => [c.id, { customer: c, orders: 0, spent: 0 }]));
  for (const o of orders) {
    const r = map.get(o.customerId);
    if (!r) continue;
    r.orders += 1;
    if (isRevenueOrder(o)) r.spent += o.total;
    if (!r.lastOrder || o.createdAt > r.lastOrder) r.lastOrder = o.createdAt;
  }
  return [...map.values()].sort((a, b) => b.spent - a.spent);
}

export function paymentBreakdown(orders: Order[]) {
  const map = new Map<string, { method: string; orders: number; revenue: number }>();
  for (const o of orders) {
    const r = map.get(o.paymentMethod) ?? { method: o.paymentMethod, orders: 0, revenue: 0 };
    r.orders += 1;
    if (isRevenueOrder(o)) r.revenue += o.total;
    map.set(o.paymentMethod, r);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

/* ---------------- Profit ---------------- */

/**
 * One sold product line with its share of the order money.
 * Profit = what the line sold for after order discounts, before GST and shipping,
 * minus the original (purchase) price of the pairs sold.
 */
export interface SaleLine {
  orderId: string;
  createdAt: string;
  channel: "online" | "pos";
  productId: string;
  name: string;
  units: number;
  /** Paid by the customer for this line, incl. GST, after discounts (shipping excluded). */
  sales: number;
  /** Sales before GST. */
  net: number;
  /** Original price × pairs. */
  cost: number;
  profit: number;
}

export function saleLines(orders: Order[]): SaleLine[] {
  const out: SaleLine[] = [];
  for (const o of orders) {
    if (!isRevenueOrder(o)) continue;
    const gross = o.items.reduce((a, it) => a + it.price * it.quantity, 0);
    if (gross <= 0) continue;
    const paid = Math.max(0, o.total - o.shipping);
    const net = Math.max(0, paid - o.tax);
    for (const it of o.items) {
      const share = (it.price * it.quantity) / gross;
      const lineNet = net * share;
      const cost = (it.cost ?? 0) * it.quantity;
      out.push({
        orderId: o.id,
        createdAt: o.createdAt,
        channel: o.channel ?? "online",
        productId: it.productId,
        name: it.name,
        units: it.quantity,
        sales: paid * share,
        net: lineNet,
        cost,
        profit: lineNet - cost,
      });
    }
  }
  return out;
}

export interface ProfitSummary {
  sales: number;
  net: number;
  cost: number;
  profit: number;
  /** Profit as % of sales before GST. */
  margin: number;
  units: number;
  orders: number;
  /** GST collected on these sales (sales incl. GST minus sales before GST). */
  gst: number;
}

export function summarizeProfit(lines: SaleLine[]): ProfitSummary {
  const s = { sales: 0, net: 0, cost: 0, profit: 0, units: 0 };
  const orders = new Set<string>();
  for (const l of lines) {
    s.sales += l.sales;
    s.net += l.net;
    s.cost += l.cost;
    s.profit += l.profit;
    s.units += l.units;
    orders.add(l.orderId);
  }
  return { ...s, margin: s.net ? (s.profit / s.net) * 100 : 0, orders: orders.size, gst: Math.max(0, s.sales - s.net) };
}

export interface ProductProfitRow extends ProfitSummary {
  id: string;
  name: string;
  product?: Product;
}

/** Sales and profit per product, most profitable first. */
export function productProfit(lines: SaleLine[], products: Product[]): ProductProfitRow[] {
  const groups = new Map<string, SaleLine[]>();
  for (const l of lines) {
    const g = groups.get(l.productId);
    if (g) g.push(l);
    else groups.set(l.productId, [l]);
  }
  const byId = new Map(products.map((p) => [p.id, p]));
  return [...groups.entries()]
    .map(([id, ls]) => ({ id, name: byId.get(id)?.name ?? ls[0].name, product: byId.get(id), ...summarizeProfit(ls) }))
    .sort((a, b) => b.profit - a.profit);
}

export interface ProfitPoint {
  key: string;
  label: string;
  start: number;
  sales: number;
  net: number;
  cost: number;
  profit: number;
}

/** Sales and profit bucketed over time (empty buckets included). */
export function profitSeries(lines: SaleLine[], from: Date, to: Date, g: Granularity = pickGranularity(from, to)): ProfitPoint[] {
  const points: ProfitPoint[] = [];
  const index = new Map<number, ProfitPoint>();
  for (let d = bucketStart(from.getTime(), g); d.getTime() <= to.getTime(); d = nextBucket(d, g)) {
    const p: ProfitPoint = { key: d.toISOString(), label: bucketLabel(d, g), start: d.getTime(), sales: 0, net: 0, cost: 0, profit: 0 };
    points.push(p);
    index.set(d.getTime(), p);
  }
  for (const l of lines) {
    const t = new Date(l.createdAt).getTime();
    if (t < from.getTime() || t > to.getTime()) continue;
    const p = index.get(bucketStart(t, g).getTime());
    if (!p) continue;
    p.sales += l.sales;
    p.net += l.net;
    p.cost += l.cost;
    p.profit += l.profit;
  }
  return points.map((p) => ({ ...p, sales: Math.round(p.sales), net: Math.round(p.net), cost: Math.round(p.cost), profit: Math.round(p.profit) }));
}
