"use client";

import { CalendarRange, ChartColumn, IndianRupee, Layers, Package, ShoppingBag, TrendingUp, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Input, PageHeader, Tabs } from "@/components/ui";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { endOfDay, inRange, pickGranularity, startOfDay, type Granularity } from "@/lib/analytics";
import { useCategoryStore, useCustomerStore, useOrderStore, useProductStore } from "@/store/entities";
import { cn } from "@/utils/cn";
import { formatDate, toDateInput } from "@/utils/format";
import {
  CategoryReport,
  CustomerReport,
  OrderReport,
  ProductReport,
  ReportSkeleton,
  RevenueReport,
  SalesReport,
  type ReportContext,
} from "./tabs";
import { ProfitReport } from "./ProfitReport";

const TABS = [
  { value: "sales", label: "Sales", icon: <ChartColumn /> },
  { value: "profit", label: "Profit", icon: <TrendingUp /> },
  { value: "revenue", label: "Revenue", icon: <IndianRupee /> },
  { value: "products", label: "Products", icon: <Package /> },
  { value: "categories", label: "Categories", icon: <Layers /> },
  { value: "customers", label: "Customers", icon: <Users /> },
  { value: "orders", label: "Orders", icon: <ShoppingBag /> },
] as const;
type TabValue = (typeof TABS)[number]["value"];

const PRESETS = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "7D", days: 7 },
  { value: "30d", label: "30D", days: 30 },
  { value: "90d", label: "90D", days: 90 },
  { value: "12m", label: "12M", days: 365 },
  { value: "custom", label: "Custom", days: 0 },
] as const;
type Preset = (typeof PRESETS)[number]["value"];

/** Module-level so render stays pure (reads the clock). */
function presetRange(preset: Preset, customFrom: string, customTo: string) {
  if (preset === "custom" && customFrom && customTo) {
    const from = startOfDay(new Date(customFrom));
    const to = endOfDay(new Date(customTo));
    return from <= to ? { from, to } : { from: startOfDay(new Date(customTo)), to: endOfDay(new Date(customFrom)) };
  }
  const days = PRESETS.find((p) => p.value === preset)?.days || 30;
  const to = endOfDay(Date.now());
  const from = startOfDay(to.getTime() - (days - 1) * 86_400_000);
  return { from, to };
}

function defaultCustom() {
  return { from: toDateInput(new Date(Date.now() - 29 * 86_400_000)), to: toDateInput(new Date()) };
}

export function ReportsView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const loading = useSimulatedLoading(450);
  const tabParam = params.get("tab");
  const tab: TabValue = TABS.some((t) => t.value === tabParam) ? (tabParam as TabValue) : "sales";

  const [preset, setPreset] = useState<Preset>("30d");
  const [custom, setCustom] = useState(defaultCustom);
  const [granularity, setGranularity] = useState<Granularity | "auto">("auto");

  const orders = useOrderStore((s) => s.items);
  const products = useProductStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const customers = useCustomerStore((s) => s.items);

  const range = useMemo(() => presetRange(preset, custom.from, custom.to), [preset, custom]);
  const rangedOrders = useMemo(() => orders.filter((o) => inRange(o.createdAt, range.from, range.to)), [orders, range]);
  const g = granularity === "auto" ? pickGranularity(range.from, range.to) : granularity;

  const ctx: ReportContext = {
    from: range.from,
    to: range.to,
    granularity: g,
    orders: rangedOrders,
    allOrders: orders,
    products,
    categories,
    customers,
  };

  const setTab = (v: TabValue) => {
    const next = new URLSearchParams(params.toString());
    next.set("tab", v);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  return (
    <div>
      <PageHeader title="Reports" description="Analyse sales, profit, revenue, products, customers and orders for any period." />

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 text-sm font-medium text-fg">
            <CalendarRange className="h-4 w-4 text-accent" /> Date range
          </span>
          <div className="flex rounded-xl border border-line bg-bg/60 p-1" role="group" aria-label="Date range preset">
            {PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPreset(p.value)}
                aria-pressed={preset === p.value}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  preset === p.value ? "bg-accent text-accent-fg" : "text-muted hover:text-fg",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" aria-label="From date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className="h-9 w-40" />
              <span className="text-xs text-subtle">to</span>
              <Input type="date" aria-label="To date" value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className="h-9 w-40" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span>
            {formatDate(range.from)} – {formatDate(range.to)} · <span className="text-fg">{rangedOrders.length}</span> {rangedOrders.length === 1 ? "order" : "orders"}
          </span>
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as Granularity | "auto")}
            className="h-8 cursor-pointer rounded-lg border border-line bg-bg px-2 text-xs text-fg focus:outline-none [&>option]:bg-card"
            aria-label="Group by"
          >
            <option value="auto">Group: Auto ({g})</option>
            <option value="day">Group: Daily</option>
            <option value="week">Group: Weekly</option>
            <option value="month">Group: Monthly</option>
          </select>
        </div>
      </div>

      <Tabs tabs={TABS.map((t) => ({ ...t }))} value={tab} onChange={setTab} className="mb-5" />

      {loading ? (
        <ReportSkeleton />
      ) : (
        <div key={`${tab}-${preset}`}>
          {tab === "sales" && <SalesReport {...ctx} />}
          {tab === "profit" && <ProfitReport {...ctx} />}
          {tab === "revenue" && <RevenueReport {...ctx} />}
          {tab === "products" && <ProductReport {...ctx} />}
          {tab === "categories" && <CategoryReport {...ctx} />}
          {tab === "customers" && <CustomerReport {...ctx} />}
          {tab === "orders" && <OrderReport {...ctx} />}
        </div>
      )}
    </div>
  );
}
