"use client";

import {
  ArrowLeft,
  Ban,
  CalendarDays,
  Clock,
  HandCoins,
  IndianRupee,
  Mail,
  MapPin,
  MessageSquareText,
  Pencil,
  Phone,
  Receipt,
  SearchX,
  ShoppingBag,
  Tags,
  UserCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Avatar,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  EmptyState,
  Img,
  Rating,
  StatCard,
  StatusBadge,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { customerBalances } from "@/lib/balances";
import { logActivity } from "@/store/actions";
import { useCategoryStore, useCustomerStore, useOrderStore, useProductStore, useReviewStore } from "@/store/entities";
import { toast } from "@/store/ui";
import { ORDER_STATUSES, type Order } from "@/types";
import { formatDate, timeAgo } from "@/utils/format";
import { CollectBalanceModal } from "./CollectBalanceModal";
import { CustomerFormModal } from "./CustomerFormModal";

const orderFilters: FilterDef<Order>[] = [
  { key: "status", label: "Statuses", options: ORDER_STATUSES.map((s) => ({ label: s, value: s })), predicate: (o, v) => o.status === v },
];

export function CustomerProfile() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const fmt = useCurrency();
  const customers = useCustomerStore((s) => s.items);
  const update = useCustomerStore((s) => s.update);
  const allOrders = useOrderStore((s) => s.items);
  const products = useProductStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const allReviews = useReviewStore((s) => s.items);
  const [editOpen, setEditOpen] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);

  const customer = useMemo(() => customers.find((c) => c.id === id), [customers, id]);
  /** Pending (unpaid) amount from part-paid POS sales. */
  const balance = useMemo(() => customerBalances(allOrders).get(id), [allOrders, id]);
  const orders = useMemo(() => allOrders.filter((o) => o.customerId === id), [allOrders, id]);
  const reviews = useMemo(() => allReviews.filter((r) => r.customerId === id), [allReviews, id]);

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "Cancelled");
    const spent = valid.reduce((a, o) => a + o.total, 0);
    const last = orders.reduce<string | null>((acc, o) => (!acc || o.createdAt > acc ? o.createdAt : acc), null);
    return { count: orders.length, spent, avg: valid.length ? spent / valid.length : 0, last };
  }, [orders]);

  const favorites = useMemo(() => {
    const prodQty = new Map<string, number>();
    const catQty = new Map<string, number>();
    orders
      .filter((o) => o.status !== "Cancelled")
      .forEach((o) =>
        o.items.forEach((it) => {
          prodQty.set(it.productId, (prodQty.get(it.productId) ?? 0) + it.quantity);
          const p = products.find((x) => x.id === it.productId);
          if (p) catQty.set(p.categoryId, (catQty.get(p.categoryId) ?? 0) + it.quantity);
        }),
      );
    const topProducts = [...prodQty.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([pid, qty]) => ({ product: products.find((p) => p.id === pid), qty, pid }));
    const totalCat = [...catQty.values()].reduce((a, b) => a + b, 0);
    const topCategories = [...catQty.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([cid, qty]) => ({ name: categories.find((c) => c.id === cid)?.name ?? "Unknown", qty, pct: totalCat ? (qty / totalCat) * 100 : 0 }));
    return { topProducts, topCategories };
  }, [orders, products, categories]);

  const columns = useMemo<Column<Order>[]>(
    () => [
      {
        key: "number",
        header: "Order",
        sortValue: (o) => o.number,
        cell: (o) => (
          <Link href={`/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-[13px] font-medium text-fg hover:text-accent">
            {o.number}
          </Link>
        ),
      },
      { key: "date", header: "Date", sortValue: (o) => new Date(o.createdAt).getTime(), cell: (o) => <span className="whitespace-nowrap text-muted">{formatDate(o.createdAt)}</span> },
      {
        key: "items",
        header: "Items",
        cell: (o) => (
          <div className="flex items-center gap-2">
            <Img src={o.items[0]?.image} alt="" className="h-8 w-8 rounded-lg border border-line" />
            <span className="max-w-44 truncate text-xs text-muted">
              {o.items[0]?.name}
              {o.items.length > 1 && <span className="text-accent"> +{o.items.length - 1}</span>}
            </span>
          </div>
        ),
      },
      { key: "payment", header: "Payment", hideBelow: "2xl", cell: (o) => <span className="text-xs text-muted">{o.paymentMethod}</span> },
      { key: "total", header: "Total", align: "right", sortValue: (o) => o.total, cell: (o) => <span className="font-semibold tabular-nums">{fmt(o.total)}</span> },
      { key: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => <StatusBadge status={o.status} /> },
    ],
    [fmt],
  );

  if (!customer) {
    return (
      <Card>
        <EmptyState
          icon={<SearchX />}
          title="Customer not found"
          description="This customer doesn't exist or may have been deleted."
          action={
            <ButtonLink href="/customers" variant="secondary" icon={<ArrowLeft className="h-4 w-4" />}>
              Back to customers
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const toggleBlock = () => {
    const next = customer.status === "active" ? "blocked" : "active";
    update(customer.id, { status: next });
    logActivity("customer", `Customer “${customer.name}” ${next === "blocked" ? "blocked" : "unblocked"}`);
    toast.success(next === "blocked" ? "Customer blocked" : "Customer unblocked", customer.name);
  };
  const a = customer.address;

  return (
    <div>
      <Link href="/customers" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-accent">
        <ArrowLeft className="h-3.5 w-3.5" /> All customers
      </Link>

      {/* Profile header */}
      <Card className="relative mb-6 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(80%_120%_at_0%_0%,rgba(198,255,0,0.14),transparent_60%)]" />
        <CardBody className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={customer.name} size={72} className="ring-4 ring-card" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-fg">{customer.name}</h1>
                <StatusBadge status={customer.status} />
              </div>
              <p className="mt-1 text-sm text-muted">
                Customer since {formatDate(customer.createdAt)} · {customer.gender}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant={customer.status === "active" ? "danger" : "success"} icon={customer.status === "active" ? <Ban className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />} onClick={toggleBlock}>
              {customer.status === "active" ? "Block account" : "Unblock account"}
            </Button>
            <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditOpen(true)}>
              Edit profile
            </Button>
          </div>
        </CardBody>
        <div className="relative grid gap-4 border-t border-line px-5 py-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <InfoItem icon={<Mail />} label="Email" value={<a href={`mailto:${customer.email}`} className="hover:text-accent">{customer.email}</a>} />
          <InfoItem icon={<Phone />} label="Phone" value={customer.phone} />
          <InfoItem icon={<MapPin />} label="Address" value={`${a.line1}${a.line2 ? `, ${a.line2}` : ""}, ${a.city}, ${a.state} ${a.pincode}`} />
          <InfoItem icon={<CalendarDays />} label="Registered" value={formatDate(customer.createdAt)} />
        </div>
      </Card>

      {balance.amount > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-warning/30 bg-warning/10 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
            <HandCoins className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Pending amount</p>
            <p className="text-2xl font-semibold tabular-nums text-warning">{fmt(balance.amount)}</p>
            <p className="text-xs text-muted">
              {balance.orders.length} {balance.orders.length === 1 ? "sale" : "sales"} not fully paid:{" "}
              {balance.orders.map((o, i) => (
                <span key={o.id}>
                  {i > 0 && ", "}
                  <Link href={`/orders/${o.id}`} className="text-fg hover:text-accent">
                    {o.number}
                  </Link>
                </span>
              ))}
            </p>
          </div>
          <Button icon={<HandCoins className="h-4 w-4" />} onClick={() => setCollectOpen(true)}>
            Pay pending amount
          </Button>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Total Orders" value={stats.count} icon={<ShoppingBag />} tone="info" />
        <StatCard index={1} label="Total Spent" value={fmt(stats.spent)} icon={<IndianRupee />} tone="accent" highlight hint="Excludes cancelled" />
        <StatCard index={2} label="Avg. Order Value" value={fmt(stats.avg)} icon={<Receipt />} tone="violet" />
        <StatCard index={3} label="Last Order" value={stats.last ? timeAgo(stats.last) : "—"} icon={<Clock />} tone="warning" hint={stats.last ? formatDate(stats.last) : "No orders yet"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div>
            <h2 className="mb-3 text-base font-semibold text-fg">Order history</h2>
            <DataTable<Order>
              data={orders}
              columns={columns}
              searchText={(o) => `${o.number} ${o.items.map((i) => i.name).join(" ")}`}
              searchPlaceholder="Search orders…"
              filters={orderFilters}
              initialSort={{ key: "date", dir: "desc" }}
              minTableWidth={560}
              pageSize={5}
              onRowClick={(o) => router.push(`/orders/${o.id}`)}
              empty={{ title: "No orders yet", description: "This customer hasn't placed an order.", icon: <ShoppingBag /> }}
            />
          </div>

          <Card>
            <CardHeader title="Reviews" description={`${reviews.length} review${reviews.length !== 1 ? "s" : ""} written`} icon={<MessageSquareText />} />
            <CardBody>
              {reviews.length === 0 ? (
                <EmptyState className="py-8" icon={<MessageSquareText />} title="No reviews" description="This customer hasn't reviewed any products yet." />
              ) : (
                <ul className="space-y-3">
                  {reviews.map((r) => (
                    <li key={r.id} className="rounded-xl border border-line bg-bg/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Rating value={r.rating} />
                          <span className="text-sm font-medium text-fg">{r.title}</span>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{r.comment}</p>
                      <p className="mt-2 text-xs text-subtle">
                        on{" "}
                        <Link href={`/products/${r.productId}`} className="text-muted hover:text-accent">
                          {r.productName}
                        </Link>{" "}
                        · {formatDate(r.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Favorite categories" icon={<Tags />} />
            <CardBody>
              {favorites.topCategories.length === 0 ? (
                <p className="text-sm text-subtle">No purchase data yet.</p>
              ) : (
                <ul className="space-y-3.5">
                  {favorites.topCategories.map((c) => (
                    <li key={c.name}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="text-fg">{c.name}</span>
                        <span className="text-xs text-muted">
                          {c.qty} pair{c.qty !== 1 ? "s" : ""} · {c.pct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-card-2">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${c.pct}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Most purchased" icon={<UserRound />} />
            <CardBody>
              {favorites.topProducts.length === 0 ? (
                <p className="text-sm text-subtle">No purchase data yet.</p>
              ) : (
                <ul className="space-y-3">
                  {favorites.topProducts.map(({ product, qty, pid }) => (
                    <li key={pid} className="flex items-center gap-3">
                      <Img src={product?.thumbnail} alt={product?.name ?? ""} className="h-11 w-11 shrink-0 rounded-xl border border-line" />
                      <div className="min-w-0 flex-1">
                        {product ? (
                          <Link href={`/products/${product.id}`} className="block truncate text-sm font-medium text-fg hover:text-accent">
                            {product.name}
                          </Link>
                        ) : (
                          <p className="text-sm text-muted">Removed product</p>
                        )}
                        <p className="text-xs text-subtle">{product?.sku}</p>
                      </div>
                      <span className="rounded-md bg-card-2 px-2 py-0.5 text-xs font-medium text-muted">×{qty}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <CustomerFormModal open={editOpen} customer={customer} onClose={() => setEditOpen(false)} />
      <CollectBalanceModal customer={collectOpen ? customer : null} onClose={() => setCollectOpen(false)} />
    </div>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-card-2 text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wider text-subtle">{label}</p>
        <p className="mt-0.5 break-words text-sm text-fg">{value}</p>
      </div>
    </div>
  );
}
