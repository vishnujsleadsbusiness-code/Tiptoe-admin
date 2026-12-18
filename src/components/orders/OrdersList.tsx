"use client";

import {
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  IndianRupee,
  PackageCheck,
  Printer,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  Avatar,
  Button,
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
import { updateOrderStatus } from "@/store/actions";
import { useOrderStore } from "@/store/entities";
import { toast } from "@/store/ui";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, type Order, type OrderStatus } from "@/types";
import { formatDate, formatTime } from "@/utils/format";
import { downloadCSV } from "@/utils/helpers";
import { CancelOrderDialog } from "./CancelOrderDialog";
import { InvoiceModal } from "./Invoice";
import { OrderStatusModal } from "./OrderStatusModal";
import { canCancel, canTransition, orderQuantity, orderSearchText, orderToCsvRow } from "./orderUtils";

type TabValue = "All" | OrderStatus;

const FILTERS: FilterDef<Order>[] = [
  {
    key: "method",
    label: "Methods",
    options: PAYMENT_METHODS.filter((m) => m !== "Cash").map((m) => ({ label: m, value: m })),
    predicate: (o, v) => o.paymentMethod === v,
  },
  {
    key: "payment",
    label: "Payments",
    options: PAYMENT_STATUSES.map((m) => ({ label: m, value: m })),
    predicate: (o, v) => o.paymentStatus === v,
  },
];

export function OrdersList() {
  const router = useRouter();
  const params = useSearchParams();
  const fmt = useCurrency();
  const loading = useSimulatedLoading();
  const allOrders = useOrderStore((s) => s.items);
  // In-store (POS) sales have their own page: /pos-orders.
  const orders = useMemo(() => allOrders.filter((o) => o.channel !== "pos"), [allOrders]);

  const initialStatus = params.get("status");
  const [tab, setTab] = useState<TabValue>(
    initialStatus && (ORDER_STATUSES as readonly string[]).includes(initialStatus) ? (initialStatus as OrderStatus) : "All",
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [statusOrder, setStatusOrder] = useState<Order | null>(null);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: orders.length };
    ORDER_STATUSES.forEach((s) => (c[s] = 0));
    orders.forEach((o) => (c[o.status] += 1));
    return c;
  }, [orders]);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    return {
      today: orders.filter((o) => new Date(o.createdAt).toDateString() === today).length,
      pending: orders.filter((o) => o.status === "Pending").length,
      inTransit: orders.filter((o) => ["Processing", "Shipped", "Out for Delivery"].includes(o.status)).length,
      revenue: orders.filter((o) => o.status === "Delivered").reduce((a, o) => a + o.total, 0),
    };
  }, [orders]);

  const tabData = useMemo(() => (tab === "All" ? orders : orders.filter((o) => o.status === tab)), [orders, tab]);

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
        header: "Order ID",
        sortValue: (o) => o.number,
        cell: (o) => (
          <Link href={`/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap font-mono text-[13px] font-medium text-fg hover:text-accent">
            {o.number}
          </Link>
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
              <p className="truncate text-xs text-subtle">{o.customerEmail}</p>
            </div>
          </div>
        ),
      },
      {
        key: "products",
        header: "Products",
        cell: (o) => (
          <div className="flex items-center gap-2">
            <Img src={o.items[0]?.image} alt={o.items[0]?.name ?? ""} className="h-9 w-9 shrink-0 rounded-lg border border-line" />
            <div className="min-w-0">
              <p className="max-w-40 truncate text-xs text-fg">{o.items[0]?.name}</p>
              {o.items.length > 1 && <p className="text-[11px] text-accent">+{o.items.length - 1} more</p>}
            </div>
          </div>
        ),
      },
      { key: "qty", header: "Qty", align: "center", sortValue: orderQuantity, cell: (o) => <span className="text-muted">{orderQuantity(o)}</span> },
      {
        key: "date",
        header: "Date",
        sortValue: (o) => new Date(o.createdAt).getTime(),
        cell: (o) => (
          <div className="whitespace-nowrap">
            <p className="text-sm text-fg">{formatDate(o.createdAt)}</p>
            <p className="text-[11px] text-subtle">{formatTime(o.createdAt)}</p>
          </div>
        ),
      },
      {
        key: "total",
        header: "Total",
        align: "right",
        sortValue: (o) => o.total,
        cell: (o) => <span className="font-semibold tabular-nums text-fg">{fmt(o.total)}</span>,
      },
      { key: "method", header: "Payment", sortValue: (o) => o.paymentMethod, cell: (o) => <span className="text-xs text-muted">{o.paymentMethod}</span> },
      { key: "pstatus", header: "Pay Status", sortValue: (o) => o.paymentStatus, cell: (o) => <StatusBadge status={o.paymentStatus} /> },
      { key: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => <StatusBadge status={o.status} /> },
      {
        key: "actions",
        header: "",
        align: "right",
        cell: (o) => (
          <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-0.5">
            <Button variant="ghost" size="icon-sm" title="View details" aria-label={`View ${o.number}`} onClick={() => router.push(`/orders/${o.id}`)}>
              <Eye className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Update status"
              aria-label={`Update status of ${o.number}`}
              disabled={o.status === "Cancelled" || o.status === "Returned"}
              onClick={() => setStatusOrder(o)}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" title="Print invoice" aria-label={`Invoice for ${o.number}`} onClick={() => setInvoiceOrder(o)}>
              <Printer className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Cancel order"
              aria-label={`Cancel ${o.number}`}
              disabled={!canCancel(o.status)}
              onClick={() => setCancelOrder(o)}
              className="hover:bg-danger/10 hover:text-danger"
            >
              <XCircle className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [fmt, router],
  );

  const bulkUpdate = async (ids: string[], status: OrderStatus, clear: () => void) => {
    let updated = 0;
    // One at a time, so each order's stock change is saved in order.
    for (const id of ids) {
      const o = orders.find((x) => x.id === id);
      if (o && canTransition(o.status, status) && (await updateOrderStatus(id, status))) updated++;
    }
    const skipped = ids.length - updated;
    if (updated) toast.success(`${updated} order${updated > 1 ? "s" : ""} marked ${status}`, skipped ? `${skipped} skipped (status change not allowed)` : undefined);
    else toast.warning("No orders updated", `None of the selected orders can move to ${status}.`);
    clear();
  };

  const exportRows = (rows: Order[], name: string) => {
    if (downloadCSV(name, rows.map(orderToCsvRow))) toast.success("Export ready", `${rows.length} orders exported to CSV.`);
    else toast.warning("Nothing to export");
  };

  return (
    <div>
      <PageHeader
        title="Online Orders"
        description="Track, fulfil and ship orders placed on the website. In-store sales are under POS Orders."
        actions={
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => exportRows(tabData.filter(dateFilter), `tiptoe-online-orders-${new Date().toISOString().slice(0, 10)}`)}>
            Export CSV
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Online Orders Today" value={stats.today} icon={<CalendarClock />} tone="info" hint={`${orders.length} all time`} />
        <StatCard index={1} label="Pending" value={stats.pending} icon={<ShoppingBag />} tone="warning" hint="Awaiting confirmation" />
        <StatCard index={2} label="In Fulfilment" value={stats.inTransit} icon={<Truck />} tone="violet" hint="Processing & shipped" />
        <StatCard index={3} label="Delivered Revenue" value={fmt(stats.revenue, { compact: true })} icon={<IndianRupee />} tone="accent" highlight hint={`${counts.Delivered} delivered`} />
      </div>

      <Tabs<TabValue>
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[{ value: "All", label: "All", count: counts.All }, ...ORDER_STATUSES.map((s) => ({ value: s as TabValue, label: s, count: counts[s] }))]}
      />

      <DataTable<Order>
        data={tabData}
        columns={columns}
        loading={loading}
        searchText={orderSearchText}
        searchPlaceholder="Search order ID, customer, email…"
        filters={FILTERS}
        extraFilter={dateFilter}
        initialSort={{ key: "date", dir: "desc" }}
        selectable
        onRowClick={(o) => router.push(`/orders/${o.id}`)}
        toolbar={
          <div className="flex items-center gap-2">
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
          <>
            <Button size="sm" variant="secondary" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => bulkUpdate(ids, "Confirmed", clear)}>
              Confirm
            </Button>
            <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => bulkUpdate(ids, "Processing", clear)}>
              Processing
            </Button>
            <Button size="sm" variant="secondary" icon={<PackageCheck className="h-3.5 w-3.5" />} onClick={() => bulkUpdate(ids, "Shipped", clear)}>
              Shipped
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportRows(orders.filter((o) => ids.includes(o.id)), "tiptoe-orders-selected")}
            >
              Export
            </Button>
          </>
        )}
        empty={{ title: "No orders", description: tab === "All" ? "Online orders will appear here once customers check out on the website." : `No ${tab.toLowerCase()} online orders right now.`, icon: <ShoppingBag /> }}
      />

      <OrderStatusModal order={statusOrder ? (orders.find((o) => o.id === statusOrder.id) ?? null) : null} open={!!statusOrder} onClose={() => setStatusOrder(null)} />
      <CancelOrderDialog order={cancelOrder} open={!!cancelOrder} onClose={() => setCancelOrder(null)} />
      <InvoiceModal order={invoiceOrder} open={!!invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
