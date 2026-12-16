"use client";

import {
  // CircleCheckBig, // phase 1: "Completed Orders" card hidden
  // Clock3, // phase 1: Pending Orders card is hidden
  IndianRupee,
  Package,
  PiggyBank,
  CalendarClock,
  ReceiptText,
  TrendingUp,
  HandCoins,
  PackageX,
  ShoppingBag,
  Users,
} from "lucide-react";
import { useMemo } from "react";
import { Skeleton, StatCard } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { isRevenueOrder, pctChange, saleLines, summarizeProfit } from "@/lib/analytics";
import { customerBalances } from "@/lib/balances";
import {
  // useActivityStore, // phase 1: Recent Activity panel is hidden
  useCategoryStore,
  useCustomerStore,
  useOrderStore,
  useProductStore,
} from "@/store/entities";
// import { useSettingsStore } from "@/store/settings"; // only used by the removed welcome banner
import type { Customer, Order, Product } from "@/types";
import { formatNumber } from "@/utils/format";
import { CategoryPerformanceChart, DailySalesChart, MonthlyRevenueChart /* , OrdersOverviewChart */ } from "./charts"; // phase 1: Orders Overview is hidden
import { BestSellers, LowStockAlerts, /* RecentActivity, */ RecentOrders, TopCategories } from "./panels"; // phase 1: Recent Activity is hidden
import { ProfitPanel } from "./ProfitPanel";
// import { WelcomeHero } from "./WelcomeHero"; // welcome banner removed from the dashboard

const DAY = 86_400_000;

/** Kept outside the component: reads the clock, which React render must not do. */
function computeKpis(orders: Order[], products: Product[], customers: Customer[]) {
  const now = Date.now();
  const last30 = orders.filter((o) => now - +new Date(o.createdAt) <= 30 * DAY);
  const prev30 = orders.filter((o) => {
    const age = now - +new Date(o.createdAt);
    return age > 30 * DAY && age <= 60 * DAY;
  });
  const rev = (list: typeof orders) => list.filter(isRevenueOrder).reduce((a, o) => a + o.total, 0);
  const newCustomers = customers.filter((c) => now - +new Date(c.createdAt) <= 30 * DAY).length;
  const prevCustomers = customers.filter((c) => {
    const age = now - +new Date(c.createdAt);
    return age > 30 * DAY && age <= 60 * DAY;
  }).length;
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const today = orders.filter((o) => +new Date(o.createdAt) >= startToday.getTime());
  const valid30 = last30.filter(isRevenueOrder);
  const profit = summarizeProfit(saleLines(orders));
  const profitOf = (list: Order[]) => summarizeProfit(saleLines(list)).profit;
  const todayProfit = summarizeProfit(saleLines(today));
  return {
    profit: profit.profit,
    margin: profit.margin,
    profitDelta: pctChange(profitOf(last30), profitOf(prev30)),
    /** GST collected on in-store (POS) bills, last 30 days. */
    gstCollected: summarizeProfit(saleLines(last30.filter((o) => o.channel === "pos"))).gst,
    todayRevenue: rev(today),
    todayOrders: today.length,
    /** Today: profit (net sales before GST minus original cost), margin and pairs sold. */
    todayProfit: todayProfit.profit,
    todayMargin: todayProfit.margin,
    todayUnits: todayProfit.units,
    aov30: valid30.length ? rev(valid30) / valid30.length : 0,
    revenue: rev(orders),
    revenueDelta: pctChange(rev(last30), rev(prev30)),
    orders: orders.length,
    ordersDelta: pctChange(last30.length, prev30.length),
    products: products.length,
    activeProducts: products.filter((p) => p.active && p.status === "published").length,
    customers: customers.length,
    customersDelta: pctChange(newCustomers, prevCustomers),
    pending: orders.filter((o) => o.status === "Pending").length,
    completed: orders.filter((o) => o.status === "Delivered").length,
    lowStock: products.filter((p) => p.stock <= p.lowStockThreshold).length,
    outOfStock: products.filter((p) => p.stock === 0).length,
  };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept for the commented-out welcome banner
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function DashboardView() {
  const loading = useSimulatedLoading(500);
  const fmt = useCurrency();
  const orders = useOrderStore((s) => s.items);
  const products = useProductStore((s) => s.items);
  const customers = useCustomerStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  // const activities = useActivityStore((s) => s.items); // phase 1: Recent Activity is hidden
  // const name = useSettingsStore((s) => s.settings.profile.name); // only used by the removed welcome banner

  const kpi = useMemo(() => computeKpis(orders, products, customers), [orders, products, customers]);
  /** Pending amounts from part-paid POS sales. */
  const balances = useMemo(() => customerBalances(orders), [orders]);

  return (
    <div>
      {/* Welcome banner removed from the dashboard (kept here, commented, to restore; also restore the WelcomeHero import, greeting() and name).
      <WelcomeHero
        greeting={greeting()}
        firstName={name.split(" ")[0]}
        dateLabel={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        pending={kpi.pending}
        lowStock={kpi.lowStock}
        (snapshot boxes were removed earlier; today's numbers are in the Today cards below)
        snapshot={[
          { label: "Today", value: fmt(kpi.todayRevenue, { compact: true }) },
          { label: "Orders today", value: formatNumber(kpi.todayOrders) },
          { label: "AOV · 30d", value: fmt(kpi.aov30, { compact: true }) },
        ]}
      />
      */}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          {/* Today: sales amount, number of orders and profit */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
            <StatCard index={0} label="Today's sales" value={fmt(kpi.todayRevenue)} icon={<CalendarClock />} hint={`${formatNumber(kpi.todayUnits)} ${kpi.todayUnits === 1 ? "pair" : "pairs"} sold today`} href="/pos-orders" />
            <StatCard index={1} label="Today's orders" value={formatNumber(kpi.todayOrders)} icon={<ReceiptText />} tone="info" hint="Bills made today" href="/pos-orders" />
            <StatCard index={2} label="Today's profit" value={fmt(kpi.todayProfit)} icon={<TrendingUp />} tone="success" hint={`${kpi.todayMargin.toFixed(1)}% margin · before GST`} href="/reports?tab=profit" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard index={0} /* highlight: removed so it looks like the other cards */ label="Total Sales" value={fmt(kpi.revenue)} icon={<IndianRupee />} delta={kpi.revenueDelta} hint="last 30 days vs prior" href="/reports?tab=sales" />
            <StatCard index={1} label="Total Profit" value={fmt(kpi.profit)} icon={<PiggyBank />} tone="success" delta={kpi.profitDelta} hint={`${kpi.margin.toFixed(1)}% margin · 30 days vs prior`} href="/reports?tab=profit" />
            <StatCard index={2} label="Total Orders" value={formatNumber(kpi.orders)} icon={<ShoppingBag />} tone="info" delta={kpi.ordersDelta} hint="last 30 days vs prior" href="/reports?tab=orders" />
            <StatCard index={3} label="Total Products" value={formatNumber(kpi.products)} icon={<Package />} tone="violet" hint={`${kpi.activeProducts} live on storefront`} href="/products" />
          </div>
          {/* Row 2: Customers, Balance to collect, Low stock (Pending Orders hidden in phase 1). */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
            <StatCard index={4} label="Total Customers" value={formatNumber(kpi.customers)} icon={<Users />} tone="success" delta={kpi.customersDelta} hint="new signups vs prior" href="/customers" />
            {/* Phase 1: Online Orders and Inventory are hidden, so these cards no longer link there. */}
            {/* Phase 1: Pending Orders card is hidden.
            <StatCard index={5} label="Pending Orders" value={formatNumber(kpi.pending)} icon={<Clock3 />} tone="warning" hint="Awaiting confirmation" href="/orders?status=Pending" />
            */}
            {/* <StatCard index={5} label="Completed Orders" value={formatNumber(kpi.completed)} icon={<CircleCheckBig />} tone="success" hint={`${kpi.orders ? ((kpi.completed / kpi.orders) * 100).toFixed(0) : 0}% fulfilment rate`} href="/orders?status=Delivered" /> */}
            <StatCard index={5} label="Balance to collect" value={fmt(balances.total)} icon={<HandCoins />} tone="warning" hint={`${balances.customers} ${balances.customers === 1 ? "customer" : "customers"} · View`} href="/customers?pending=1" />
            <StatCard index={6} label="Low Stock Products" value={formatNumber(kpi.lowStock)} icon={<PackageX />} tone="danger" hint={`${kpi.outOfStock} out of stock`} href="/products" /* href="/inventory" */ />
            {/* Hidden for now (the GST amount is not shown on the dashboard). Uncomment to show GST collected:
            <StatCard index={7} label="GST collected" value={fmt(kpi.gstCollected)} icon={<ReceiptIndianRupee />} tone="info" hint="In-store · last 30 days" href="/reports?tab=profit" />
            */}
          </div>

          <ProfitPanel orders={orders} products={products} />

          {/* Phase 1: Orders Overview is hidden, so the revenue chart takes the full width.
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <MonthlyRevenueChart orders={orders} />
            </div>
            <OrdersOverviewChart orders={orders} />
          </div>
          */}
          <MonthlyRevenueChart orders={orders} />

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <DailySalesChart orders={orders} />
            <CategoryPerformanceChart orders={orders} products={products} categories={categories} />
          </div>

          {/* Phase 1: Recent Activity is hidden, so Recent Orders takes the full width.
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <RecentOrders orders={orders} />
            </div>
            <RecentActivity activities={activities} />
          </div>
          */}
          <RecentOrders orders={orders} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <BestSellers orders={orders} products={products} />
            <TopCategories orders={orders} products={products} categories={categories} />
            <LowStockAlerts products={products} />
          </div>
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
