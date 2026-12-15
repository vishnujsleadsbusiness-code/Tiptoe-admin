"use client";

import { Ban, Download, Eye, HandCoins, IndianRupee, Pencil, Trash2, UserCheck, UserPlus, Users, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  Avatar,
  Button,
  ConfirmDialog,
  DataTable,
  PageHeader,
  StatCard,
  StatusBadge,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { customerBalances } from "@/lib/balances";
import { logActivity } from "@/store/actions";
import { useCustomerStore, useOrderStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Customer } from "@/types";
import { formatDate, timeAgo } from "@/utils/format";
import { downloadCSV } from "@/utils/helpers";
import { CollectBalanceModal } from "./CollectBalanceModal";
import { CustomerFormModal } from "./CustomerFormModal";
import { useCustomerStats } from "./useCustomerStats";

const searchText = (c: Customer) => `${c.name} ${c.email} ${c.phone}`;

export function CustomersList() {
  const router = useRouter();
  const fmt = useCurrency();
  const loading = useSimulatedLoading();
  const customers = useCustomerStore((s) => s.items);
  const update = useCustomerStore((s) => s.update);
  const remove = useCustomerStore((s) => s.remove);
  const removeMany = useCustomerStore((s) => s.removeMany);
  const stats = useCustomerStats();
  const orders = useOrderStore((s) => s.items);
  /** Pending (unpaid) amounts from part-paid POS sales. */
  const balances = useMemo(() => customerBalances(orders), [orders]);
  const params = useSearchParams();
  const pendingOnly = params.get("pending") === "1";
  const [collecting, setCollecting] = useState<Customer | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [bulkDelete, setBulkDelete] = useState<{ ids: string[]; clear: () => void } | null>(null);

  const summary = useMemo(() => {
    const now = new Date();
    const active = customers.filter((c) => c.status === "active").length;
    const newThisMonth = customers.filter((c) => {
      const d = new Date(c.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    const buyers = customers.filter((c) => stats.get(c.id).orders > 0);
    const ltv = buyers.length ? buyers.reduce((a, c) => a + stats.get(c.id).spent, 0) / buyers.length : 0;
    return { active, newThisMonth, ltv };
  }, [customers, stats]);

  const filters = useMemo<FilterDef<Customer>[]>(() => {
    const cities = Array.from(new Set(customers.map((c) => c.address.city))).sort();
    return [
      {
        key: "status",
        label: "Statuses",
        options: [
          { label: "Active", value: "active" },
          { label: "Blocked", value: "blocked" },
        ],
        predicate: (c, v) => c.status === v,
      },
      { key: "city", label: "Cities", options: cities.map((c) => ({ label: c, value: c })), predicate: (c, v) => c.address.city === v },
      {
        key: "pending",
        label: "All balances",
        options: [{ label: "Pending amount", value: "1" }],
        predicate: (c) => balances.get(c.id).amount > 0,
      },
    ];
  }, [customers, balances]);

  const toggleBlock = useCallback(
    (c: Customer) => {
      const next = c.status === "active" ? "blocked" : "active";
      update(c.id, { status: next });
      logActivity("customer", `Customer “${c.name}” ${next === "blocked" ? "blocked" : "unblocked"}`);
      toast.success(next === "blocked" ? "Customer blocked" : "Customer unblocked", c.name);
    },
    [update],
  );

  const columns = useMemo<Column<Customer>[]>(
    () => [
      {
        key: "name",
        header: "Customer",
        sortValue: (c) => c.name,
        cell: (c) => (
          <div className="flex items-center gap-3">
            <Avatar name={c.name} size={36} />
            <div className="min-w-0">
              <Link href={`/customers/${c.id}`} onClick={(e) => e.stopPropagation()} className="block truncate font-medium text-fg hover:text-accent">
                {c.name}
              </Link>
              <p className="truncate text-xs text-subtle">{c.email}</p>
            </div>
          </div>
        ),
      },
      { key: "phone", header: "Phone", hideBelow: "2xl" /* was "xl"; room for the Pending column */, cell: (c) => <span className="whitespace-nowrap text-xs text-muted">{c.phone}</span> },
      { key: "city", header: "City", hideBelow: "2xl", sortValue: (c) => c.address.city, cell: (c) => <span className="text-muted">{c.address.city}</span> },
      {
        key: "registered",
        header: "Registered",
        hideBelow: "3xl",
        sortValue: (c) => new Date(c.createdAt).getTime(),
        cell: (c) => <span className="whitespace-nowrap text-muted">{formatDate(c.createdAt)}</span>,
      },
      {
        key: "orders",
        header: "Orders",
        align: "center",
        sortValue: (c) => stats.get(c.id).orders,
        cell: (c) => <span className="font-medium text-fg">{stats.get(c.id).orders}</span>,
      },
      {
        key: "spent",
        header: "Total Spent",
        align: "right",
        sortValue: (c) => stats.get(c.id).spent,
        cell: (c) => <span className="font-semibold tabular-nums text-fg">{fmt(stats.get(c.id).spent)}</span>,
      },
      {
        key: "pending",
        header: "Pending",
        align: "right",
        sortValue: (c) => balances.get(c.id).amount,
        cell: (c) => {
          const due = balances.get(c.id).amount;
          if (due <= 0) return <span className="text-subtle">—</span>;
          return (
            <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center justify-end gap-2">
              <span className="whitespace-nowrap font-semibold tabular-nums text-warning">{fmt(due)}</span>
              <Button size="sm" variant="secondary" icon={<HandCoins className="h-3.5 w-3.5" />} onClick={() => setCollecting(c)} aria-label={`Collect pending amount from ${c.name}`}>
                Pay
              </Button>
            </div>
          );
        },
      },
      {
        key: "last",
        header: "Last Order",
        hideBelow: "3xl", // was "2xl"; room for the Pending column
        sortValue: (c) => stats.get(c.id).lastOrder ?? "",
        cell: (c) => {
          const last = stats.get(c.id).lastOrder;
          return <span className="whitespace-nowrap text-xs text-muted">{last ? timeAgo(last) : "—"}</span>;
        },
      },
      { key: "status", header: "Status", sortValue: (c) => c.status, cell: (c) => <StatusBadge status={c.status} /> },
      {
        key: "actions",
        header: "",
        align: "right",
        cell: (c) => (
          <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-0.5">
            <Button variant="ghost" size="icon-sm" title="View profile" aria-label={`View ${c.name}`} onClick={() => router.push(`/customers/${c.id}`)}>
              <Eye className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Edit"
              aria-label={`Edit ${c.name}`}
              onClick={() => {
                setEditing(c);
                setFormOpen(true);
              }}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title={c.status === "active" ? "Block" : "Unblock"}
              aria-label={`${c.status === "active" ? "Block" : "Unblock"} ${c.name}`}
              onClick={() => toggleBlock(c)}
              className={c.status === "active" ? "hover:text-warning" : "hover:text-success"}
            >
              {c.status === "active" ? <Ban className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon-sm" title="Delete" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)} className="hover:bg-danger/10 hover:text-danger">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [fmt, stats, balances, router, toggleBlock],
  );

  const exportCsv = () => {
    const rows = customers.map((c) => {
      const s = stats.get(c.id);
      return {
        Name: c.name,
        Email: c.email,
        Phone: c.phone,
        Gender: c.gender,
        City: c.address.city,
        State: c.address.state,
        Registered: c.createdAt.slice(0, 10),
        Orders: s.orders,
        "Total Spent": s.spent,
        "Pending Amount": balances.get(c.id).amount,
        "Last Order": s.lastOrder?.slice(0, 10) ?? "",
        Status: c.status,
      };
    });
    if (downloadCSV("tiptoe-customers", rows)) toast.success("Export ready", `${rows.length} customers exported.`);
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        description="View customer profiles, spending and account status."
        actions={
          <>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
              Export CSV
            </Button>
            <Button
              icon={<UserPlus className="h-4 w-4" />}
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              Add customer
            </Button>
          </>
        }
      />

      {/* Was 4 cards (xl:grid-cols-4); the Pending amount card was added. */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        <StatCard index={0} label="Total Customers" value={customers.length} icon={<Users />} tone="info" />
        <StatCard index={1} label="Active" value={summary.active} icon={<UserRoundCheck />} tone="success" hint={`${customers.length - summary.active} blocked`} />
        <StatCard index={2} label="New This Month" value={summary.newThisMonth} icon={<UserPlus />} tone="violet" />
        <StatCard index={3} label="Avg. Lifetime Value" value={fmt(summary.ltv)} icon={<IndianRupee />} tone="accent" highlight hint="Per purchasing customer" />
        <StatCard
          index={4}
          label="Pending amount"
          value={fmt(balances.total)}
          icon={<HandCoins />}
          tone="warning"
          hint={`${balances.customers} ${balances.customers === 1 ? "customer" : "customers"} · ${pendingOnly ? "showing" : "View"}`}
          href={pendingOnly ? "/customers" : "/customers?pending=1"}
        />
      </div>

      <DataTable<Customer>
        key={pendingOnly ? "pending" : "all"}
        initialFilters={pendingOnly ? { pending: "1" } : undefined}
        data={customers}
        columns={columns}
        loading={loading}
        searchText={searchText}
        searchPlaceholder="Search name, email or phone…"
        filters={filters}
        initialSort={pendingOnly ? { key: "pending", dir: "desc" } : { key: "spent", dir: "desc" }}
        selectable
        onRowClick={(c) => router.push(`/customers/${c.id}`)}
        bulkActions={(ids, clear) => (
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={<UserCheck className="h-3.5 w-3.5" />}
              onClick={() => {
                ids.forEach((id) => update(id, { status: "active" }));
                toast.success(`${ids.length} customers activated`);
                clear();
              }}
            >
              Activate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Ban className="h-3.5 w-3.5" />}
              onClick={() => {
                ids.forEach((id) => update(id, { status: "blocked" }));
                toast.success(`${ids.length} customers blocked`);
                clear();
              }}
            >
              Block
            </Button>
            <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setBulkDelete({ ids, clear })}>
              Delete
            </Button>
          </>
        )}
        empty={{
          title: "No customers yet",
          description: "Customers will appear here when they register.",
          icon: <Users />,
          action: (
            <Button size="sm" icon={<UserPlus className="h-3.5 w-3.5" />} onClick={() => setFormOpen(true)}>
              Add customer
            </Button>
          ),
        }}
      />

      <CustomerFormModal open={formOpen} customer={editing} onClose={() => setFormOpen(false)} />
      <CollectBalanceModal customer={collecting} onClose={() => setCollecting(null)} />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="The customer account will be removed. Their past orders remain in order history."
        onConfirm={() => {
          if (!deleting) return;
          remove(deleting.id);
          logActivity("customer", `Customer “${deleting.name}” deleted`);
          toast.success("Customer deleted", deleting.name);
          setDeleting(null);
        }}
      />
      <ConfirmDialog
        open={!!bulkDelete}
        onClose={() => setBulkDelete(null)}
        title={`Delete ${bulkDelete?.ids.length} customers?`}
        description="Selected customer accounts will be removed. Past orders remain in order history."
        onConfirm={() => {
          if (!bulkDelete) return;
          removeMany(bulkDelete.ids);
          logActivity("customer", `${bulkDelete.ids.length} customers deleted`);
          toast.success(`${bulkDelete.ids.length} customers deleted`);
          bulkDelete.clear();
          setBulkDelete(null);
        }}
      />
    </div>
  );
}
