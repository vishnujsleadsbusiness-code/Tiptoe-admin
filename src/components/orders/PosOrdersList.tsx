"use client";

import { CalendarClock, CalendarRange, Download, Eye, IndianRupee, Pencil, ReceiptText, ScanBarcode, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { ReceiptModal } from "@/components/pos/Receipt";
import {
  Avatar,
  Button,
  ButtonLink,
  ConfirmDialog,
  DataTable,
  Img,
  Input,
  PageHeader,
  StatCard,
  StatusBadge,
  Tabs,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { useOrderStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Order } from "@/types";
import { formatDate, formatTime, toDateInput } from "@/utils/format";
import { cn } from "@/utils/cn";

/** Quick date ranges for the From/To filter (Today = daily). */
const DATE_PRESETS = [
  { label: "Today", days: 1 },
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "All", days: 0 },
] as const;

/** From/To strings for a preset. Module-level: reads the clock, which render must not do. */
function presetDates(days: number) {
  if (!days) return { from: "", to: "" };
  return { from: toDateInput(new Date(Date.now() - (days - 1) * 86_400_000)), to: toDateInput(new Date()) };
}
import { downloadCSV } from "@/utils/helpers";
import { EditPosOrderModal } from "./EditPosOrderModal";
import { orderQuantity, orderSearchText, orderToCsvRow } from "./orderUtils";

type TabValue = "All" | "Completed" | "Returned" | "Cancelled";

const isCompleted = (o: Order) => o.status !== "Returned" && o.status !== "Cancelled";

const TAB_FILTER: Record<TabValue, (o: Order) => boolean> = {
  All: () => true,
  Completed: isCompleted,
  Returned: (o) => o.status === "Returned",
  Cancelled: (o) => o.status === "Cancelled",
};

function startOfDay(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
}

function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
}

const bills = (n: number) => `${n} bill${n === 1 ? "" : "s"}`;
const pairs = (n: number) => `${n} pair${n === 1 ? "" : "s"}`;

function posCsvRow(o: Order) {
  return {
    ...orderToCsvRow(o),
    Cashier: o.pos?.cashier ?? "",
    "Cash Received": o.pos?.tendered ?? "",
    "Change Given": o.pos?.change ?? "",
    Reference: o.pos?.reference ?? "",
    "Round Off": o.pos?.roundOff ?? 0,
  };
}

/** In-store sales rung up on the Point of Sale screen. */
export function PosOrdersList() {
  const router = useRouter();
  const fmt = useCurrency();
  const loading = useSimulatedLoading();
  const allOrders = useOrderStore((s) => s.items);
  const orders = useMemo(() => allOrders.filter((o) => o.channel === "pos"), [allOrders]);

  const [tab, setTab] = useState<TabValue>("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  /** Bill waiting for the delete confirmation. */
  const [deleting, setDeleting] = useState<Order | null>(null);
  const removeOrder = useOrderStore((s) => s.remove);
  const confirmDelete = () => {
    if (!deleting) return;
    removeOrder(deleting.id);
    toast.success("Bill deleted", `${deleting.number} was removed.`);
    setDeleting(null);
  };

  const counts = useMemo(() => {
    const c = { All: orders.length, Completed: 0, Returned: 0, Cancelled: 0 } as Record<TabValue, number>;
    orders.forEach((o) => {
      if (o.status === "Returned") c.Returned++;
      else if (o.status === "Cancelled") c.Cancelled++;
      else c.Completed++;
    });
    return c;
  }, [orders]);

  const stats = useMemo(() => {
    const day = startOfDay();
    const month = startOfMonth();
    const done = orders.filter(isCompleted);
    const today = done.filter((o) => o.createdAt >= day);
    const thisMonth = done.filter((o) => o.createdAt >= month);
    const sum = (list: Order[]) => list.reduce((a, o) => a + o.total, 0);
    return {
      todayRevenue: sum(today),
      todayBills: today.length,
      monthRevenue: sum(thisMonth),
      monthBills: thisMonth.length,
      monthUnits: thisMonth.reduce((a, o) => a + orderQuantity(o), 0),
      avgBill: done.length ? sum(done) / done.length : 0,
      bills: done.length,
    };
  }, [orders]);

  const filters = useMemo<FilterDef<Order>[]>(() => {
    const methods = [...new Set(orders.map((o) => o.paymentMethod))].sort();
    const cashiers = [...new Set(orders.map((o) => o.pos?.cashier).filter((c): c is string => !!c))].sort();
    return [
      { key: "method", label: "Payments", options: methods.map((m) => ({ label: m, value: m })), predicate: (o, v) => o.paymentMethod === v },
      { key: "cashier", label: "Cashiers", options: cashiers.map((c) => ({ label: c, value: c })), predicate: (o, v) => o.pos?.cashier === v },
    ];
  }, [orders]);

  const tabData = useMemo(() => orders.filter(TAB_FILTER[tab]), [orders, tab]);

  const dateFilter = useCallback(
    (o: Order) => {
      const t = new Date(o.createdAt).getTime();
      if (from && t < new Date(`${from}T00:00:00`).getTime()) return false;
      if (to && t > new Date(`${to}T23:59:59`).getTime()) return false;
      return true;
    },
    [from, to],
  );

  const columns = useMemo<Column<Order>[]>(
    () => [
      {
        key: "number",
        header: "Bill No.",
        sortValue: (o) => o.number,
        cell: (o) => (
          <Link href={`/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap font-mono text-[13px] font-medium text-fg hover:text-accent">
            {o.number}
          </Link>
        ),
      },
      {
        key: "date",
        header: "Date & Time",
        sortValue: (o) => new Date(o.createdAt).getTime(),
        cell: (o) => (
          <div className="whitespace-nowrap">
            <p className="text-sm text-fg">{formatDate(o.createdAt)}</p>
            <p className="text-[11px] text-subtle">{formatTime(o.createdAt)}</p>
          </div>
        ),
      },
      {
        key: "customer",
        header: "Customer",
        sortValue: (o) => o.customerName,
        cell: (o) => (
          <div className="flex items-center gap-2.5">
            <Avatar name={o.customerName} size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{o.customerName}</p>
              <p className="truncate text-xs text-subtle">{o.customerPhone || "No customer record"}</p>
            </div>
          </div>
        ),
      },
      {
        key: "products",
        header: "Items",
        sortValue: orderQuantity,
        cell: (o) => (
          <div className="flex items-center gap-2">
            <Img src={o.items[0]?.image} alt={o.items[0]?.name ?? ""} className="h-9 w-9 shrink-0 rounded-lg border border-line" />
            <div className="min-w-0">
              <p className="max-w-36 truncate text-xs text-fg">{o.items[0]?.name}</p>
              <p className="text-[11px] text-subtle">
                {pairs(orderQuantity(o))}
                {o.items.length > 1 && <span className="text-accent"> · +{o.items.length - 1} more</span>}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: "method",
        header: "Payment",
        sortValue: (o) => o.paymentMethod,
        cell: (o) => (
          <div className="whitespace-nowrap">
            <p className="text-xs text-fg">{o.paymentMethod}</p>
            {o.pos?.reference && <p className="max-w-28 truncate text-[11px] text-subtle">Ref {o.pos.reference}</p>}
          </div>
        ),
      },
      { key: "cashier", header: "Cashier", sortValue: (o) => o.pos?.cashier ?? "", cell: (o) => <span className="whitespace-nowrap text-xs text-muted">{o.pos?.cashier ?? "—"}</span> },
      {
        key: "total",
        header: "Total",
        align: "right",
        sortValue: (o) => o.total,
        cell: (o) => <span className="font-semibold tabular-nums text-fg">{fmt(o.total)}</span>,
      },
      { key: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => (isCompleted(o) ? <StatusBadge status="Paid" /> : <StatusBadge status={o.status} />) },
      {
        key: "actions",
        header: "",
        align: "right",
        cell: (o) => (
          <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-0.5">
            <Button variant="ghost" size="icon-sm" title="View details" aria-label={`View ${o.number}`} onClick={() => router.push(`/orders/${o.id}`)}>
              <Eye className="h-4 w-4" />
            </Button>
            {isCompleted(o) && (
              <Button variant="ghost" size="icon-sm" title="Edit POS order" aria-label={`Edit ${o.number}`} onClick={() => setEditOrder(o)}>
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" title="Print receipt" aria-label={`Receipt for ${o.number}`} onClick={() => setReceiptOrder(o)}>
              <ReceiptText className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" title="Delete bill" aria-label={`Delete ${o.number}`} onClick={() => setDeleting(o)} className="text-muted hover:text-danger">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [fmt, router],
  );

  const exportRows = (rows: Order[], name: string) => {
    if (downloadCSV(name, rows.map(posCsvRow))) toast.success("Export ready", `${rows.length} POS bills exported to CSV.`);
    else toast.warning("Nothing to export");
  };

  return (
    <div>
      <PageHeader
        title="POS Orders"
        description="In-store sales billed at the counter."
        actions={
          <>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => exportRows(tabData.filter(dateFilter), `tiptoe-pos-orders-${new Date().toISOString().slice(0, 10)}`)}>
              Export CSV
            </Button>
            <ButtonLink href="/pos" icon={<ScanBarcode className="h-4 w-4" />}>
              New sale
            </ButtonLink>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Store Sales Today" value={fmt(stats.todayRevenue, { compact: true })} icon={<CalendarClock />} tone="accent" highlight hint={bills(stats.todayBills)} />
        <StatCard index={1} label="This Month" value={fmt(stats.monthRevenue, { compact: true })} icon={<CalendarRange />} tone="info" hint={`${bills(stats.monthBills)} · ${pairs(stats.monthUnits)}`} />
        <StatCard index={2} label="Average Bill" value={fmt(stats.avgBill, { compact: true })} icon={<IndianRupee />} tone="violet" hint={`across ${bills(stats.bills)}`} />
        <StatCard index={3} label="Returns" value={counts.Returned} icon={<ShoppingBag />} tone="warning" hint={`${counts.Cancelled} cancelled`} />
      </div>

      <Tabs<TabValue>
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={(["All", "Completed", "Returned", "Cancelled"] as const).map((t) => ({ value: t, label: t, count: counts[t] }))}
      />

      <DataTable<Order>
        data={tabData}
        columns={columns}
        loading={loading}
        searchText={(o) => `${orderSearchText(o)} ${o.pos?.cashier ?? ""} ${o.pos?.reference ?? ""}`}
        searchPlaceholder="Search bill no., customer, phone, reference…"
        filters={filters}
        extraFilter={dateFilter}
        initialSort={{ key: "date", dir: "desc" }}
        selectable
        onRowClick={(o) => router.push(`/orders/${o.id}`)}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-line bg-bg/60 p-1" role="group" aria-label="Date range preset">
              {DATE_PRESETS.map((p) => {
                const d = presetDates(p.days);
                const active = from === d.from && to === d.to;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFrom(d.from);
                      setTo(d.to);
                    }}
                    className={cn("cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors", active ? "bg-accent text-accent-fg" : "text-muted hover:text-fg")}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <Input type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-36" />
            <span className="text-xs text-subtle">to</span>
            <Input type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-36" />
            {(from || to) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFrom("");
                  setTo("");
                }}
              >
                Reset
              </Button>
            )}
          </div>
        }
        bulkActions={(ids, clear) => (
          <Button
            size="sm"
            variant="outline"
            icon={<Download className="h-3.5 w-3.5" />}
            onClick={() => {
              exportRows(orders.filter((o) => ids.includes(o.id)), "tiptoe-pos-orders-selected");
              clear();
            }}
          >
            Export
          </Button>
        )}
        empty={{
          title: tab === "All" ? "No store sales yet" : `No ${tab.toLowerCase()} POS bills`,
          description: tab === "All" ? "Bills you complete on the Point of Sale screen will appear here." : "Try another tab or clear the filters.",
          icon: <ReceiptText />,
        }}
      />

      {receiptOrder && <ReceiptModal order={receiptOrder} open onClose={() => setReceiptOrder(null)} />}
      <EditPosOrderModal order={editOrder} open={!!editOrder} onClose={() => setEditOrder(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title={`Delete bill ${deleting?.number ?? ""}?`}
        description={`${deleting?.customerName ?? ""} · ${deleting ? fmt(deleting.total) : ""}. The bill is removed for good and stock is not changed. To put the pairs back on the shelf, return or cancel the bill instead.`}
        confirmLabel="Delete bill"
      />
    </div>
  );
}
