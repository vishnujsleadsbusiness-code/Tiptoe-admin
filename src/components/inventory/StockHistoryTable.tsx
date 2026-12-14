"use client";

import { ArrowRight, History } from "lucide-react";
import { Badge, DataTable, type Column, type FilterDef } from "@/components/ui";
import { useStockHistoryStore } from "@/store/entities";
import type { StockHistoryEntry } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, formatTime } from "@/utils/format";

const TYPE_META: Record<StockHistoryEntry["type"], { label: string; tone: "success" | "danger" | "info" }> = {
  add: { label: "Added", tone: "success" },
  remove: { label: "Removed", tone: "danger" },
  set: { label: "Set", tone: "info" },
};

export function StockHistoryTable({ loading }: { loading?: boolean }) {
  const history = useStockHistoryStore((s) => s.items);

  const columns: Column<StockHistoryEntry>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (h) => +new Date(h.createdAt),
      cell: (h) => (
        <div>
          <p className="text-sm text-fg">{formatDate(h.createdAt)}</p>
          <p className="text-[11px] text-subtle">{formatTime(h.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "product",
      header: "Product",
      sortValue: (h) => h.productName,
      cell: (h) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-fg">{h.productName}</p>
          <p className="font-mono text-[11px] text-subtle">{h.sku}</p>
        </div>
      ),
    },
    { key: "variant", header: "Variant", sortValue: (h) => h.variant, cell: (h) => <span className="text-sm text-muted">{h.variant}</span> },
    {
      key: "type",
      header: "Type",
      sortValue: (h) => h.type,
      cell: (h) => (
        <Badge tone={TYPE_META[h.type].tone} dot>
          {TYPE_META[h.type].label}
        </Badge>
      ),
    },
    {
      key: "qty",
      header: "Qty",
      align: "right",
      sortValue: (h) => h.quantity,
      cell: (h) => (
        <span className={cn("font-semibold tabular-nums", h.type === "add" ? "text-success" : h.type === "remove" ? "text-danger" : "text-info")}>
          {h.type === "add" ? "+" : h.type === "remove" ? "−" : "="}
          {h.quantity}
        </span>
      ),
    },
    {
      key: "change",
      header: "Before → After",
      align: "center",
      cell: (h) => (
        <span className="inline-flex items-center gap-1.5 tabular-nums text-muted">
          {h.before}
          <ArrowRight className="h-3 w-3 text-subtle" />
          <span className="font-medium text-fg">{h.after}</span>
        </span>
      ),
    },
    { key: "reason", header: "Reason", cell: (h) => <p className="line-clamp-2 max-w-60 text-xs text-muted">{h.reason}</p> },
    { key: "by", header: "By", sortValue: (h) => h.by, cell: (h) => <span className="text-xs text-muted">{h.by}</span> },
  ];

  const filters: FilterDef<StockHistoryEntry>[] = [
    {
      key: "type",
      label: "Types",
      options: [
        { label: "Added", value: "add" },
        { label: "Removed", value: "remove" },
        { label: "Set", value: "set" },
      ],
      predicate: (h, v) => h.type === v,
    },
    {
      key: "kind",
      label: "Variants",
      options: [
        { label: "Size", value: "Size" },
        { label: "Color", value: "Color" },
      ],
      predicate: (h, v) => h.variant.startsWith(v),
    },
  ];

  return (
    <DataTable
      data={history}
      columns={columns}
      loading={loading}
      searchText={(h) => `${h.productName} ${h.sku} ${h.variant} ${h.reason} ${h.by}`}
      searchPlaceholder="Search history…"
      filters={filters}
      initialSort={{ key: "date", dir: "desc" }}
      empty={{ title: "No stock movements yet", description: "Adjustments you make will be recorded here.", icon: <History /> }}
    />
  );
}
