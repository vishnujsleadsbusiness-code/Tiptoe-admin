"use client";

import {
  ArrowRight,
  Boxes,
  KeyRound,
  MessageSquareText,
  Package,
  Settings2,
  ShoppingBag,
  TicketPercent,
  TriangleAlert,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Avatar, Badge, Card, CardHeader, EmptyState, Img, StatusBadge } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { categoryPerformance, productPerformance } from "@/lib/analytics";
import type { Activity, ActivityType, Category, Order, Product } from "@/types";
import { cn } from "@/utils/cn";
import { formatNumber, timeAgo } from "@/utils/format";

const viewAll = (href: string) => (
  <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
    View all <ArrowRight className="h-3 w-3" />
  </Link>
);

/* ---------------- Recent orders ---------------- */

export function RecentOrders({ orders }: { orders: Order[] }) {
  const fmt = useCurrency();
  const recent = orders.slice(0, 7);
  return (
    <Card className="h-full overflow-hidden">
      <CardHeader title="Recent Orders" description="Latest purchases across the store" action={viewAll("/pos-orders") /* phase 1: was "/orders" (Online Orders hidden) */} />
      {/* Mobile: compact list */}
      <ul className="mt-4 divide-y divide-line/60 border-t border-line sm:hidden">
        {recent.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 active:bg-card-2/50">
              <Img src={o.items[0]?.image} alt={o.items[0]?.name ?? ""} className="h-10 w-10 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">
                  {o.number} <span className="font-normal text-muted">· {o.customerName}</span>
                </span>
                <span className="block truncate text-[11px] text-subtle">
                  {timeAgo(o.createdAt)} · {o.items.length} {o.items.length === 1 ? "item" : "items"}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-sm font-semibold tabular-nums text-fg">{fmt(o.total)}</span>
                <StatusBadge status={o.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="border-y border-line bg-bg/40 text-left text-[11px] uppercase tracking-wider text-subtle">
              <th className="px-5 py-2.5 font-semibold">Order</th>
              <th className="px-3 py-2.5 font-semibold">Customer</th>
              <th className="px-3 py-2.5 font-semibold">Items</th>
              <th className="px-3 py-2.5 text-right font-semibold">Total</th>
              <th className="px-5 py-2.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((o) => (
              <tr key={o.id} className="border-b border-line/60 transition-colors last:border-0 hover:bg-card-2/50">
                <td className="px-5 py-3">
                  <Link href={`/orders/${o.id}`} className="whitespace-nowrap font-medium text-fg hover:text-accent">
                    {o.number}
                  </Link>
                  <p className="text-[11px] text-subtle">{timeAgo(o.createdAt)}</p>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={o.customerName} size={28} />
                    <span className="truncate text-fg">{o.customerName}</span>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <Img src={o.items[0]?.image} alt={o.items[0]?.name ?? ""} className="h-8 w-8 rounded-lg" />
                    <span className="text-xs text-muted">
                      {o.items[0]?.name}
                      {o.items.length > 1 && <span className="text-subtle"> +{o.items.length - 1}</span>}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-3 text-right font-medium tabular-nums text-fg">{fmt(o.total)}</td>
                <td className="px-5 py-3">
                  <StatusBadge status={o.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!recent.length && <EmptyState title="No orders yet" />}
    </Card>
  );
}

/* ---------------- Best sellers ---------------- */

export function BestSellers({ orders, products }: { orders: Order[]; products: Product[] }) {
  const fmt = useCurrency();
  const rows = useMemo(() => productPerformance(orders, products).slice(0, 5), [orders, products]);
  const max = rows[0]?.units || 1;
  return (
    <Card className="h-full">
      <CardHeader title="Best Selling Products" description="By net revenue" action={viewAll("/reports?tab=products")} />
      <ul className="space-y-3 p-5">
        {rows.map((r, i) => (
          <li key={r.id}>
            <Link href={`/products/${r.id}`} className="group flex items-center gap-3">
              <span className="w-4 text-xs font-semibold text-subtle">{i + 1}</span>
              <Img src={r.product?.thumbnail} alt={r.name} className="h-11 w-11 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg group-hover:text-accent">{r.name}</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card-2">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(r.units / max) * 100}%` }} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums text-fg">{fmt(r.revenue, { compact: true })}</p>
                <p className="text-[11px] text-subtle">{formatNumber(r.units)} sold</p>
              </div>
            </Link>
          </li>
        ))}
        {!rows.length && <EmptyState title="No sales yet" />}
      </ul>
    </Card>
  );
}

/* ---------------- Top categories ---------------- */

export function TopCategories({ orders, products, categories }: { orders: Order[]; products: Product[]; categories: Category[] }) {
  const fmt = useCurrency();
  const rows = useMemo(() => categoryPerformance(orders, products, categories).slice(0, 5), [orders, products, categories]);
  const total = rows.reduce((a, r) => a + r.revenue, 0) || 1;
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  return (
    <Card className="h-full">
      <CardHeader title="Top Categories" description="Share of top-5 revenue" action={viewAll("/reports?tab=categories")} />
      <ul className="space-y-3.5 p-5">
        {rows.map((r) => {
          const share = (r.revenue / total) * 100;
          return (
            <li key={r.id} className="flex items-center gap-3">
              <Img src={catById.get(r.id)?.image} alt={r.name} className="h-11 w-11 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-fg">{r.name}</p>
                  <p className="text-xs tabular-nums text-muted">{share.toFixed(0)}%</p>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card-2">
                  <div className="h-full rounded-full bg-accent/80" style={{ width: `${share}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-subtle">
                  {fmt(r.revenue, { compact: true })} · {formatNumber(r.units)} units
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* ---------------- Recent activity ---------------- */

const ACTIVITY_ICON: Record<ActivityType, { icon: LucideIcon; cls: string }> = {
  order: { icon: ShoppingBag, cls: "bg-info/10 text-info" },
  product: { icon: Package, cls: "bg-accent/10 text-accent" },
  inventory: { icon: Boxes, cls: "bg-warning/10 text-warning" },
  customer: { icon: UserRound, cls: "bg-violet/10 text-violet" },
  review: { icon: MessageSquareText, cls: "bg-success/10 text-success" },
  coupon: { icon: TicketPercent, cls: "bg-danger/10 text-danger" },
  content: { icon: Settings2, cls: "bg-info/10 text-info" },
  settings: { icon: Settings2, cls: "bg-fg/5 text-muted" },
  auth: { icon: KeyRound, cls: "bg-fg/5 text-muted" },
};

export function RecentActivity({ activities }: { activities: Activity[] }) {
  const items = activities.slice(0, 8);
  return (
    <Card className="h-full">
      <CardHeader title="Recent Activities" description="What changed in your store" />
      <ol className="relative space-y-4 p-5">
        {items.map((a, i) => {
          const { icon: Icon, cls } = ACTIVITY_ICON[a.type] ?? ACTIVITY_ICON.settings;
          return (
            <li key={a.id} className="relative flex gap-3">
              {i < items.length - 1 && <span className="absolute left-4 top-9 h-[calc(100%-12px)] w-px bg-line" />}
              <span className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", cls)}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-sm leading-snug text-fg">{a.message}</p>
                <p className="mt-0.5 text-[11px] text-subtle">{timeAgo(a.createdAt)}</p>
              </div>
            </li>
          );
        })}
        {!items.length && <EmptyState title="No activity yet" />}
      </ol>
    </Card>
  );
}

/* ---------------- Low stock ---------------- */

export function LowStockAlerts({ products }: { products: Product[] }) {
  const rows = useMemo(
    () => products.filter((p) => p.stock <= p.lowStockThreshold).sort((a, b) => a.stock - b.stock).slice(0, 6),
    [products],
  );
  return (
    <Card className="h-full">
      <CardHeader
        title="Low Stock Alerts"
        description="Products at or below threshold"
        icon={<TriangleAlert />}
        action={viewAll("/products") /* phase 1: was "/inventory" (Inventory hidden) */}
      />
      <ul className="space-y-2.5 p-5">
        {rows.map((p) => (
          <li key={p.id}>
            <Link
              href={`/inventory?product=${p.id}`}
              className="flex items-center gap-3 rounded-xl border border-line bg-bg/40 p-2.5 transition-colors hover:border-warning/40"
            >
              <Img src={p.thumbnail} alt={p.name} className="h-10 w-10 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">{p.name}</p>
                <p className="text-[11px] text-subtle">{p.sku}</p>
              </div>
              <Badge tone={p.stock === 0 ? "danger" : "warning"} dot>
                {p.stock === 0 ? "Out" : `${p.stock} left`}
              </Badge>
            </Link>
          </li>
        ))}
        {!rows.length && <EmptyState title="All stocked up" description="No products are below their threshold." className="py-8" />}
      </ul>
    </Card>
  );
}
