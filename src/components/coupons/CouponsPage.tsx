"use client";

import { Ban, CalendarClock, Copy, CopyPlus, Download, MoreHorizontal, Pencil, Plus, Power, TicketPercent, Trash2, Users } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Button,
  ConfirmDialog,
  DataTable,
  Dropdown,
  PageHeader,
  StatCard,
  StatusBadge,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { logActivity } from "@/store/actions";
import { useCouponStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Coupon } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, formatNumber } from "@/utils/format";
import { downloadCSV, uid } from "@/utils/helpers";
import { CouponFormModal } from "./CouponFormModal";
import { couponStatus, daysUntil } from "./utils";

const currentTime = () => Date.now();

export function CouponsPage() {
  const fmt = useCurrency();
  const loading = useSimulatedLoading();
  const coupons = useCouponStore((s) => s.items);
  const add = useCouponStore((s) => s.add);
  const update = useCouponStore((s) => s.update);
  const remove = useCouponStore((s) => s.remove);
  const removeMany = useCouponStore((s) => s.removeMany);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const [bulkDelete, setBulkDelete] = useState<{ ids: string[]; clear: () => void } | null>(null);

  const stats = useMemo(() => {
    const now = currentTime();
    const active = coupons.filter((c) => couponStatus(c, now) === "active").length;
    const expired = coupons.filter((c) => couponStatus(c, now) === "expired").length;
    const redemptions = coupons.reduce((a, c) => a + c.usedCount, 0);
    const expiringSoon = coupons.filter((c) => {
      const d = daysUntil(c.expiryDate, now);
      return c.active && d >= 0 && d <= 14;
    }).length;
    return { active, expired, redemptions, expiringSoon };
  }, [coupons]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: Coupon) => {
    setEditing(c);
    setFormOpen(true);
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Copied to clipboard", code);
    } catch {
      toast.error("Couldn't copy", "Clipboard access is blocked in this browser.");
    }
  };

  const duplicate = (c: Coupon) => {
    const codes = new Set(coupons.map((x) => x.code));
    let code = `${c.code.slice(0, 16)}COPY`.slice(0, 20);
    let n = 2;
    while (codes.has(code)) code = `${c.code.slice(0, 15)}CP${n++}`.slice(0, 20);
    add({ ...c, id: uid("cpn_"), code, usedCount: 0, active: false, createdAt: new Date().toISOString() });
    logActivity("coupon", `Coupon ${c.code} duplicated as ${code}`);
    toast.success("Coupon duplicated", `${code} created as inactive.`);
  };

  const toggle = (c: Coupon) => {
    update(c.id, { active: !c.active });
    logActivity("coupon", `Coupon ${c.code} ${c.active ? "deactivated" : "activated"}`);
    toast.success(c.active ? "Coupon deactivated" : "Coupon activated", c.code);
  };

  const confirmDelete = () => {
    if (!deleting) return;
    remove(deleting.id);
    logActivity("coupon", `Coupon ${deleting.code} deleted`);
    toast.success("Coupon deleted", deleting.code);
    setDeleting(null);
  };

  const exportCsv = () => {
    downloadCSV(
      "tiptoe-coupons",
      coupons.map((c) => ({
        Code: c.code,
        Description: c.description,
        Type: c.type,
        Value: c.value,
        "Min Purchase": c.minPurchase,
        "Max Discount": c.maxDiscount ?? "",
        Expiry: formatDate(c.expiryDate),
        "Usage Limit": c.usageLimit,
        Used: c.usedCount,
        Status: couponStatus(c),
      })),
    );
    toast.success("Export started", "Coupons CSV downloaded.");
  };

  const columns: Column<Coupon>[] = [
    {
      key: "code",
      header: "Code",
      sortValue: (c) => c.code,
      cell: (c) => (
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-dashed border-accent/40 bg-accent/5 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-accent">
            {c.code}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              copyCode(c.code);
            }}
            className="rounded-md p-1 text-subtle transition-colors hover:bg-card-2 hover:text-fg"
            aria-label={`Copy ${c.code}`}
            title="Copy code"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      cell: (c) => <span className="line-clamp-1 max-w-56 text-sm text-muted">{c.description}</span>,
    },
    {
      key: "discount",
      header: "Discount",
      sortValue: (c) => c.value,
      cell: (c) =>
        c.type === "percentage" ? (
          <div>
            <p className="font-semibold text-fg">{c.value}%</p>
            <p className="text-[11px] text-subtle">{c.maxDiscount ? `max ${fmt(c.maxDiscount)}` : "no cap"}</p>
          </div>
        ) : (
          <p className="font-semibold text-fg">{fmt(c.value)} off</p>
        ),
    },
    {
      key: "min",
      header: "Min. purchase",
      sortValue: (c) => c.minPurchase,
      cell: (c) => <span className="tabular-nums text-muted">{c.minPurchase ? fmt(c.minPurchase) : "None"}</span>,
    },
    {
      key: "expiry",
      header: "Expiry",
      sortValue: (c) => new Date(c.expiryDate).getTime(),
      cell: (c) => {
        const d = daysUntil(c.expiryDate);
        return (
          <div>
            <p className="text-sm text-fg">{formatDate(c.expiryDate)}</p>
            <p className={cn("text-[11px]", d < 0 ? "text-danger" : d <= 14 ? "text-warning" : "text-subtle")}>
              {d < 0 ? "Expired" : d === 0 ? "Expires today" : `Expires in ${d}d`}
            </p>
          </div>
        );
      },
    },
    {
      key: "usage",
      header: "Usage",
      sortValue: (c) => c.usedCount / Math.max(1, c.usageLimit),
      cell: (c) => {
        const pct = Math.min(100, (c.usedCount / Math.max(1, c.usageLimit)) * 100);
        return (
          <div className="w-32">
            <div className="flex justify-between text-[11px]">
              <span className="font-medium text-fg">{formatNumber(c.usedCount)}</span>
              <span className="text-subtle">/ {formatNumber(c.usageLimit)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-card-2">
              <div
                className={cn("h-full rounded-full", pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warning" : "bg-accent")}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortValue: (c) => couponStatus(c),
      cell: (c) => <StatusBadge status={couponStatus(c)} />,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (c) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Dropdown
            trigger={({ toggle: t }) => (
              <Button variant="ghost" size="icon-sm" onClick={t} aria-label={`Actions for ${c.code}`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            )}
            items={[
              { label: "Edit", icon: <Pencil />, onClick: () => openEdit(c) },
              { label: "Duplicate", icon: <CopyPlus />, onClick: () => duplicate(c) },
              { label: "Copy code", icon: <Copy />, onClick: () => copyCode(c.code) },
              { label: c.active ? "Deactivate" : "Activate", icon: c.active ? <Ban /> : <Power />, onClick: () => toggle(c) },
              { divider: true, label: "" },
              { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => setDeleting(c) },
            ]}
          />
        </div>
      ),
    },
  ];

  const filters: FilterDef<Coupon>[] = [
    {
      key: "type",
      label: "Types",
      options: [
        { label: "Percentage", value: "percentage" },
        { label: "Fixed amount", value: "fixed" },
      ],
      predicate: (c, v) => c.type === v,
    },
    {
      key: "status",
      label: "Statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
        { label: "Expired", value: "expired" },
      ],
      predicate: (c, v) => couponStatus(c) === v,
    },
  ];

  return (
    <>
      <PageHeader
        title="Coupons"
        description="Create and manage discount codes for your storefront."
        actions={
          <>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
              Export
            </Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Create coupon
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Active coupons" value={stats.active} icon={<TicketPercent />} highlight hint={`${coupons.length} total`} />
        <StatCard index={1} label="Total redemptions" value={formatNumber(stats.redemptions)} icon={<Users />} tone="info" hint="All time" />
        <StatCard index={2} label="Expiring in 14 days" value={stats.expiringSoon} icon={<CalendarClock />} tone="warning" hint="Active coupons" />
        <StatCard index={3} label="Expired" value={stats.expired} icon={<Ban />} tone="danger" hint="Past expiry date" />
      </div>

      <DataTable
        data={coupons}
        columns={columns}
        loading={loading}
        searchText={(c) => `${c.code} ${c.description}`}
        searchPlaceholder="Search code or description…"
        filters={filters}
        initialSort={{ key: "expiry", dir: "desc" }}
        onRowClick={openEdit}
        selectable
        bulkActions={(ids, clear) => (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                ids.forEach((id) => update(id, { active: true }));
                logActivity("coupon", `${ids.length} coupons activated`);
                toast.success(`${ids.length} coupons activated`);
                clear();
              }}
            >
              Activate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                ids.forEach((id) => update(id, { active: false }));
                logActivity("coupon", `${ids.length} coupons deactivated`);
                toast.success(`${ids.length} coupons deactivated`);
                clear();
              }}
            >
              Deactivate
            </Button>
            <Button size="sm" variant="danger" onClick={() => setBulkDelete({ ids, clear })}>
              Delete
            </Button>
          </>
        )}
        empty={{
          title: "No coupons yet",
          description: "Create your first discount code to boost conversions.",
          icon: <TicketPercent />,
          action: (
            <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Create coupon
            </Button>
          ),
        }}
      />

      <CouponFormModal open={formOpen} coupon={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title={`Delete coupon ${deleting?.code ?? ""}?`}
        description="Customers will no longer be able to apply this code. This action cannot be undone."
      />
      <ConfirmDialog
        open={!!bulkDelete}
        onClose={() => setBulkDelete(null)}
        onConfirm={() => {
          if (!bulkDelete) return;
          removeMany(bulkDelete.ids);
          logActivity("coupon", `${bulkDelete.ids.length} coupons deleted`);
          toast.success(`${bulkDelete.ids.length} coupons deleted`);
          bulkDelete.clear();
          setBulkDelete(null);
        }}
        title={`Delete ${bulkDelete?.ids.length ?? 0} coupons?`}
        description="The selected coupons will be permanently removed."
      />
    </>
  );
}
