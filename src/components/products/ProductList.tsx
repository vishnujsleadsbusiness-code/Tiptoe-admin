"use client";

import {
  // Copy, // Duplicate hidden
  Eye,
  FileDown,
  MoreHorizontal,
  Package,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Trash2,
  TriangleAlert,
  // FilePen, // phase 1: Drafts card hidden
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  ButtonLink,
  ConfirmDialog,
  DataTable,
  Dropdown,
  Img,
  PageHeader,
  StatCard,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { logActivity } from "@/store/actions";
import { useBrandStore, useCategoryStore, useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Product } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, formatNumber } from "@/utils/format";
import { downloadCSV } from "@/utils/helpers";
import { STOCK_LABEL, stockLevel, unitMargin, unitProfit, useProductActions } from "./productUtils";

type PendingDelete = { kind: "one"; product: Product } | { kind: "many"; ids: string[]; clear: () => void } | null;

export function ProductList() {
  const router = useRouter();
  const params = useSearchParams();
  const fmt = useCurrency();
  const loading = useSimulatedLoading();
  const products = useProductStore((s) => s.items);
  const update = useProductStore((s) => s.update);
  const removeMany = useProductStore((s) => s.removeMany);
  const categories = useCategoryStore((s) => s.items);
  const brands = useBrandStore((s) => s.items);
  // const { duplicate, toggleActive, destroy } = useProductActions();
  const { toggleActive, destroy } = useProductActions(); // duplicate: hidden
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const brandName = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b.name])), [brands]);
  const categoryName = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories]);

  const stats = useMemo(
    () => ({
      total: products.length,
      // phase 1: drafts removed, so the cards count active products instead of published / drafts.
      // published: products.filter((p) => p.status === "published").length,
      // drafts: products.filter((p) => p.status === "draft").length,
      active: products.filter((p) => p.active).length,
      low: products.filter((p) => stockLevel(p) !== "in").length,
    }),
    [products],
  );

  const columns = useMemo<Column<Product>[]>(
    () => [
      {
        key: "name",
        header: "Product",
        sortValue: (p) => p.name,
        cell: (p) => (
          <Link href={`/products/${p.id}`} className="group flex min-w-48 items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <Img src={p.thumbnail} alt={p.name} fit="contain" /* was cover (cropped) */ className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white p-0.5" />
            <span className="min-w-0">
              <span className="block truncate font-medium text-fg transition-colors group-hover:text-accent">{p.name}</span>
              <span className="flex items-center gap-1.5 text-xs text-subtle">
                <span className="font-mono 3xl:hidden">{p.sku} ·</span>
                {p.gender}
                {p.shoeType ? ` · ${p.shoeType}` : "" /* was: {p.gender} · {p.shoeType} (shoe type is no longer asked) */}
                {p.featured && <span className="text-accent">· Featured</span>}
              </span>
            </span>
          </Link>
        ),
      },
      { key: "sku", header: "SKU", hideBelow: "3xl", sortValue: (p) => p.sku, cell: (p) => <span className="whitespace-nowrap font-mono text-xs text-muted">{p.sku}</span> },
      { key: "brand", header: "Brand", hideBelow: "2xl", sortValue: (p) => brandName[p.brandId] ?? "", cell: (p) => <span className="text-muted">{brandName[p.brandId] ?? "—"}</span> },
      {
        key: "category",
        header: "Category",
        hideBelow: "3xl",
        sortValue: (p) => categoryName[p.categoryId] ?? "",
        cell: (p) => <span className="text-muted">{categoryName[p.categoryId] ?? "—"}</span>,
      },
      {
        key: "cost",
        header: "Original price",
        align: "right",
        sortValue: (p) => p.costPrice ?? 0,
        cell: (p) => <span className="whitespace-nowrap tabular-nums text-muted">{p.costPrice ? fmt(p.costPrice) : "—"}</span>,
      },
      {
        key: "price",
        header: "Sale price",
        align: "right",
        sortValue: (p) => p.discountPrice ?? p.price,
        cell: (p) => (
          <div className="whitespace-nowrap">
            <p className="font-medium tabular-nums text-fg">{fmt(p.discountPrice ?? p.price)}</p>
            {p.discountPrice ? <p className="text-[11px] tabular-nums text-subtle line-through">{fmt(p.price)}</p> : null}
          </div>
        ),
      },
      {
        key: "profit",
        header: "Profit / pair",
        align: "right",
        sortValue: (p) => unitProfit(p),
        cell: (p) => {
          if (!p.costPrice) return <span className="text-subtle">—</span>;
          const profit = unitProfit(p);
          return (
            <div className="whitespace-nowrap">
              <p className={cn("font-medium tabular-nums", profit < 0 ? "text-danger" : "text-success")}>{fmt(profit)}</p>
              <p className="text-[11px] tabular-nums text-subtle">{unitMargin(p).toFixed(0)}% margin</p>
            </div>
          );
        },
      },
      {
        key: "stock",
        header: "Stock",
        sortValue: (p) => p.stock,
        cell: (p) => {
          const lvl = stockLevel(p);
          return (
            <div className="flex items-center gap-2">
              <span className="w-8 tabular-nums">{formatNumber(p.stock)}</span>
              {lvl !== "in" && (
                <Badge tone={lvl === "out" ? "danger" : "warning"} dot>
                  {lvl === "out" ? "Out" : "Low"}
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        key: "status",
        header: "Status",
        sortValue: (p) => String(p.active), // phase 1: was `${p.status}-${p.active}`
        cell: (p) => (
          <div className="flex flex-col items-start gap-1">
            {/* Phase 1: drafts removed.
            <Badge tone={p.status === "published" ? "success" : "neutral"} dot>
              {p.status === "published" ? "Published" : "Draft"}
            </Badge>
            {!p.active && <Badge tone="danger">Inactive</Badge>}
            */}
            <Badge tone={p.active ? "success" : "danger"} dot>
              {p.active ? "Active" : "Inactive"}
            </Badge>
          </div>
        ),
      },
      {
        key: "created",
        header: "Created",
        hideBelow: "3xl",
        sortValue: (p) => +new Date(p.createdAt),
        cell: (p) => <span className="whitespace-nowrap text-xs text-muted">{formatDate(p.createdAt)}</span>,
      },
      {
        key: "actions",
        header: <span className="sr-only">Actions</span>,
        align: "right",
        cell: (p) => (
          <div onClick={(e) => e.stopPropagation()} className="inline-flex">
            <Dropdown
              trigger={({ toggle }) => (
                <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={`Actions for ${p.name}`}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              )}
              items={[
                { label: "View details", icon: <Eye />, onClick: () => router.push(`/products/${p.id}`) },
                { label: "Edit", icon: <Pencil />, onClick: () => router.push(`/products/${p.id}/edit`) },
                // { label: "Duplicate", icon: <Copy />, onClick: () => duplicate(p) }, // Duplicate hidden
                {
                  label: p.active ? "Deactivate" : "Activate",
                  icon: p.active ? <PowerOff /> : <Power />,
                  onClick: () => toggleActive(p),
                },
                { divider: true, label: "" },
                { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => setPendingDelete({ kind: "one", product: p }) },
              ]}
            />
          </div>
        ),
      },
    ],
    // [brandName, categoryName, fmt, router, duplicate, toggleActive],
    [brandName, categoryName, fmt, router, toggleActive],
  );

  const filters = useMemo<FilterDef<Product>[]>(
    () => [
      {
        key: "category",
        label: "Categories",
        options: categories.map((c) => ({ label: c.name, value: c.id })),
        predicate: (p, v) => p.categoryId === v,
      },
      {
        key: "brand",
        label: "Brands",
        options: brands.map((b) => ({ label: b.name, value: b.id })),
        predicate: (p, v) => p.brandId === v,
      },
      {
        key: "status",
        label: "Statuses",
        options: [
          // { label: "Published", value: "published" }, // phase 1: drafts removed
          // { label: "Draft", value: "draft" },
          { label: "Active", value: "active" },
          { label: "Inactive", value: "inactive" },
        ],
        predicate: (p, v) => (v === "active" ? p.active : v === "inactive" ? !p.active : p.status === v),
      },
      {
        key: "stock",
        label: "Stock levels",
        options: (["in", "low", "out"] as const).map((l) => ({ label: STOCK_LABEL[l], value: l })),
        predicate: (p, v) => stockLevel(p) === v,
      },
    ],
    [categories, brands],
  );

  const setActiveMany = (ids: string[], active: boolean, clear: () => void) => {
    ids.forEach((id) => update(id, { active }));
    logActivity("product", `${ids.length} products ${active ? "activated" : "deactivated"}`);
    toast.success(`${ids.length} product${ids.length > 1 ? "s" : ""} ${active ? "activated" : "deactivated"}`);
    clear();
  };

  const exportCsv = () => {
    const ok = downloadCSV(
      `tiptoe-products-${new Date().toISOString().slice(0, 10)}`,
      products.map((p) => ({
        Name: p.name,
        SKU: p.sku,
        Brand: brandName[p.brandId] ?? "",
        Category: categoryName[p.categoryId] ?? "",
        "Original Price": p.costPrice ?? "",
        "Sale Price (MRP)": p.price,
        "Discount Price": p.discountPrice ?? "",
        "Profit per Pair": p.costPrice ? unitProfit(p) : "",
        "Margin %": p.costPrice ? Number(unitMargin(p).toFixed(1)) : "",
        Stock: p.stock,
        Status: p.status,
        Active: p.active ? "Yes" : "No",
        Created: formatDate(p.createdAt),
      })),
    );
    if (ok) toast.success("Export started", "Products CSV downloaded.");
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "one") {
      destroy(pendingDelete.product);
    } else {
      removeMany(pendingDelete.ids);
      logActivity("product", `${pendingDelete.ids.length} products deleted`);
      toast.success(`${pendingDelete.ids.length} products deleted`);
      pendingDelete.clear();
    }
    setPendingDelete(null);
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Manage your footwear catalog, pricing, media and availability."
        actions={
          <>
            <Button variant="secondary" icon={<FileDown className="h-4 w-4" />} onClick={exportCsv}>
              Export
            </Button>
            <ButtonLink href="/products/new" icon={<Plus className="h-4 w-4" />}>
              Add Product
            </ButtonLink>
          </>
        }
      />

      {/* Phase 1: was 4 cards (xl:grid-cols-4) including Published and Drafts. */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        <StatCard index={0} label="Total products" value={formatNumber(stats.total)} icon={<Package />} highlight />
        {/* <StatCard index={1} label="Published" value={formatNumber(stats.published)} icon={<PackageCheck />} tone="success" /> */}
        {/* <StatCard index={2} label="Drafts" value={formatNumber(stats.drafts)} icon={<FilePen />} tone="info" /> */}
        <StatCard index={1} label="Active" value={formatNumber(stats.active)} icon={<PackageCheck />} tone="success" hint={`${formatNumber(stats.total - stats.active)} inactive`} />
        <StatCard
          index={2}
          label="Low / out of stock"
          value={formatNumber(stats.low)}
          icon={stats.low ? <TriangleAlert /> : <PackageX />}
          tone="warning"
          href="/products?stock=low" /* phase 1: was "/inventory" (Inventory hidden) */
          hint="Show low stock"
        />
      </div>

      <DataTable
        key={params.toString()}
        initialFilters={Object.fromEntries(
          (["category", "brand", "status", "stock"] as const).flatMap((k) => (params.get(k) ? [[k, params.get(k) as string]] : [])),
        )}
        data={products}
        columns={columns}
        loading={loading}
        searchText={(p) => `${p.name} ${p.sku} ${brandName[p.brandId] ?? ""}`}
        searchPlaceholder="Search by name or SKU…"
        filters={filters}
        selectable
        initialSort={{ key: "created", dir: "desc" }}
        onRowClick={(p) => router.push(`/products/${p.id}`)}
        bulkActions={(ids, clear) => (
          <>
            <Button variant="success" size="sm" icon={<Power className="h-3.5 w-3.5" />} onClick={() => setActiveMany(ids, true, clear)}>
              Activate
            </Button>
            <Button variant="secondary" size="sm" icon={<PowerOff className="h-3.5 w-3.5" />} onClick={() => setActiveMany(ids, false, clear)}>
              Deactivate
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setPendingDelete({ kind: "many", ids, clear })}
            >
              Delete
            </Button>
          </>
        )}
        empty={{
          title: "No products yet",
          description: "Add your first product to start building your catalog.",
          icon: <Package />,
          action: (
            <ButtonLink href="/products/new" size="sm" icon={<Plus className="h-3.5 w-3.5" />}>
              Add Product
            </ButtonLink>
          ),
        }}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title={pendingDelete?.kind === "many" ? `Delete ${pendingDelete.ids.length} products?` : "Delete this product?"}
        description={
          pendingDelete?.kind === "one"
            ? `“${pendingDelete.product.name}” will be permanently removed from your catalog. This cannot be undone.`
            : "The selected products will be permanently removed from your catalog. This cannot be undone."
        }
      />
    </>
  );
}
