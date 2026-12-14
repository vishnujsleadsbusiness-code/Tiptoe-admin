"use client";

import { BadgeCheck, Check, Clock, MessageSquareText, MoreHorizontal, Star, ThumbsDown, ThumbsUp, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DataTable,
  Dropdown,
  Img,
  PageHeader,
  Rating,
  StatCard,
  StatusBadge,
  Tabs,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { logActivity } from "@/store/actions";
import { useProductStore, useReviewStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Review, ReviewStatus } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, timeAgo } from "@/utils/format";

type TabValue = "all" | ReviewStatus;

function ReviewText({ title, comment }: { title: string; comment: string }) {
  const [open, setOpen] = useState(false);
  const long = comment.length > 90;
  return (
    <div className="max-w-sm">
      <p className="text-sm font-medium text-fg">{title}</p>
      <p className={cn("mt-0.5 text-xs leading-relaxed text-muted", !open && "line-clamp-2")}>{comment}</p>
      {long && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className="mt-0.5 text-[11px] font-medium text-accent hover:underline"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}

export function ReviewsPage() {
  const loading = useSimulatedLoading();
  const reviews = useReviewStore((s) => s.items);
  const update = useReviewStore((s) => s.update);
  const remove = useReviewStore((s) => s.remove);
  const removeMany = useReviewStore((s) => s.removeMany);
  const products = useProductStore((s) => s.items);

  const [tab, setTab] = useState<TabValue>("all");
  const [deleting, setDeleting] = useState<Review | null>(null);
  const [bulkDelete, setBulkDelete] = useState<{ ids: string[]; clear: () => void } | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const stats = useMemo(() => {
    const count = (s: ReviewStatus) => reviews.filter((r) => r.status === s).length;
    const approved = reviews.filter((r) => r.status === "approved");
    const avg = approved.length ? approved.reduce((a, r) => a + r.rating, 0) / approved.length : 0;
    const dist = [5, 4, 3, 2, 1].map((star) => ({ star, count: reviews.filter((r) => r.rating === star).length }));
    return { pending: count("pending"), approved: count("approved"), rejected: count("rejected"), avg, dist };
  }, [reviews]);

  const setStatus = (r: Review, status: ReviewStatus) => {
    update(r.id, { status });
    logActivity("review", `Review by ${r.customerName} on “${r.productName}” ${status}`);
    toast.success(status === "approved" ? "Review approved" : "Review rejected", `${r.customerName} · ${r.rating}★`);
  };

  const bulkStatus = (ids: string[], status: ReviewStatus, clear: () => void) => {
    ids.forEach((id) => update(id, { status }));
    logActivity("review", `${ids.length} reviews ${status}`);
    toast.success(`${ids.length} reviews ${status}`);
    clear();
  };

  const columns: Column<Review>[] = [
    {
      key: "product",
      header: "Product",
      sortValue: (r) => r.productName,
      cell: (r) => {
        const p = productMap.get(r.productId);
        return (
          <Link href={`/products/${r.productId}`} className="group flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <Img src={p?.thumbnail} alt={r.productName} className="h-10 w-10 shrink-0 rounded-lg border border-line" />
            <span className="max-w-40 truncate text-sm font-medium text-fg transition-colors group-hover:text-accent">{r.productName}</span>
          </Link>
        );
      },
    },
    {
      key: "customer",
      header: "Customer",
      sortValue: (r) => r.customerName,
      cell: (r) => (
        <div>
          <p className="text-sm text-fg">{r.customerName}</p>
          {r.verified ? (
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-success">
              <BadgeCheck className="h-3 w-3" /> Verified buyer
            </span>
          ) : (
            <span className="text-[11px] text-subtle">Unverified</span>
          )}
        </div>
      ),
    },
    { key: "rating", header: "Rating", sortValue: (r) => r.rating, cell: (r) => <Rating value={r.rating} /> },
    { key: "review", header: "Review", cell: (r) => <ReviewText title={r.title} comment={r.comment} /> },
    {
      key: "date",
      header: "Date",
      sortValue: (r) => new Date(r.createdAt).getTime(),
      cell: (r) => (
        <div className="whitespace-nowrap">
          <p className="text-sm text-fg">{formatDate(r.createdAt)}</p>
          <p className="text-[11px] text-subtle">{timeAgo(r.createdAt)}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", sortValue: (r) => r.status, cell: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status !== "approved" && (
            <Button variant="success" size="icon-sm" onClick={() => setStatus(r, "approved")} aria-label="Approve review" title="Approve">
              <Check className="h-4 w-4" />
            </Button>
          )}
          {r.status !== "rejected" && (
            <Button variant="danger" size="icon-sm" onClick={() => setStatus(r, "rejected")} aria-label="Reject review" title="Reject">
              <X className="h-4 w-4" />
            </Button>
          )}
          <Dropdown
            trigger={({ toggle }) => (
              <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label="More actions">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            )}
            items={[
              { label: "Mark as pending", icon: <Clock />, disabled: r.status === "pending", onClick: () => setStatus(r, "pending") },
              { divider: true, label: "" },
              { label: "Delete review", icon: <Trash2 />, danger: true, onClick: () => setDeleting(r) },
            ]}
          />
        </div>
      ),
    },
  ];

  const filters: FilterDef<Review>[] = [
    {
      key: "rating",
      label: "Ratings",
      options: [5, 4, 3, 2, 1].map((n) => ({ label: `${n} star${n > 1 ? "s" : ""}`, value: String(n) })),
      predicate: (r, v) => r.rating === Number(v),
    },
    {
      key: "verified",
      label: "Buyers",
      options: [
        { label: "Verified", value: "yes" },
        { label: "Unverified", value: "no" },
      ],
      predicate: (r, v) => r.verified === (v === "yes"),
    },
  ];

  const maxDist = Math.max(1, ...stats.dist.map((d) => d.count));

  return (
    <>
      <PageHeader title="Reviews" description="Moderate customer product reviews before they appear on the storefront." />

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard index={0} label="Average rating" value={`${stats.avg.toFixed(2)} / 5`} icon={<Star />} highlight hint="Approved reviews" />
          <StatCard index={1} label="Pending" value={stats.pending} icon={<Clock />} tone="warning" hint="Awaiting moderation" />
          <StatCard index={2} label="Approved" value={stats.approved} icon={<ThumbsUp />} tone="success" hint="Visible on storefront" />
          <StatCard index={3} label="Rejected" value={stats.rejected} icon={<ThumbsDown />} tone="danger" hint="Hidden from storefront" />
        </div>
        <Card>
          <CardHeader title="Rating distribution" description={`${reviews.length} reviews in total`} icon={<MessageSquareText />} />
          <CardBody className="space-y-2.5">
            {stats.dist.map((d) => (
              <div key={d.star} className="flex items-center gap-3 text-xs">
                <span className="flex w-8 items-center gap-0.5 font-medium text-fg">
                  {d.star} <Star className="h-3 w-3 fill-warning text-warning" />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-card-2">
                  <div className="h-full rounded-full bg-warning transition-all duration-500" style={{ width: `${(d.count / maxDist) * 100}%` }} />
                </div>
                <span className="w-8 text-right tabular-nums text-muted">{d.count}</span>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      <Tabs<TabValue>
        className="mb-4 w-fit max-w-full"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "all", label: "All", count: reviews.length },
          { value: "pending", label: "Pending", count: stats.pending },
          { value: "approved", label: "Approved", count: stats.approved },
          { value: "rejected", label: "Rejected", count: stats.rejected },
        ]}
      />

      <DataTable
        data={reviews}
        columns={columns}
        loading={loading}
        extraFilter={tab === "all" ? undefined : (r) => r.status === tab}
        searchText={(r) => `${r.productName} ${r.customerName} ${r.title} ${r.comment}`}
        searchPlaceholder="Search product, customer or text…"
        filters={filters}
        initialSort={{ key: "date", dir: "desc" }}
        selectable
        bulkActions={(ids, clear) => (
          <>
            <Button size="sm" variant="success" icon={<Check className="h-3.5 w-3.5" />} onClick={() => bulkStatus(ids, "approved", clear)}>
              Approve
            </Button>
            <Button size="sm" variant="secondary" icon={<X className="h-3.5 w-3.5" />} onClick={() => bulkStatus(ids, "rejected", clear)}>
              Reject
            </Button>
            <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setBulkDelete({ ids, clear })}>
              Delete
            </Button>
          </>
        )}
        empty={{ title: "No reviews", description: "Customer reviews will appear here.", icon: <MessageSquareText /> }}
      />

      {stats.pending > 0 && tab !== "pending" && (
        <p className="mt-3 text-xs text-subtle">
          <Badge tone="warning" dot>
            {stats.pending} pending
          </Badge>{" "}
          <button type="button" onClick={() => setTab("pending")} className="ml-1 text-accent hover:underline">
            Review the moderation queue →
          </button>
        </p>
      )}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          remove(deleting.id);
          logActivity("review", `Review by ${deleting.customerName} deleted`);
          toast.success("Review deleted");
          setDeleting(null);
        }}
        title="Delete this review?"
        description={`The review by ${deleting?.customerName ?? ""} on “${deleting?.productName ?? ""}” will be permanently removed.`}
      />
      <ConfirmDialog
        open={!!bulkDelete}
        onClose={() => setBulkDelete(null)}
        onConfirm={() => {
          if (!bulkDelete) return;
          removeMany(bulkDelete.ids);
          logActivity("review", `${bulkDelete.ids.length} reviews deleted`);
          toast.success(`${bulkDelete.ids.length} reviews deleted`);
          bulkDelete.clear();
          setBulkDelete(null);
        }}
        title={`Delete ${bulkDelete?.ids.length ?? 0} reviews?`}
        description="The selected reviews will be permanently removed."
      />
    </>
  );
}
