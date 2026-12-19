"use client";

import { AlertTriangle, Boxes, Download, History, Layers, PackageCheck, PackageX, Palette, Ruler, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Button,
  DataTable,
  Img,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Tabs,
  type Column,
} from "@/components/ui";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { useCategoryStore, useProductStore, useStockHistoryStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Product } from "@/types";
import { cn } from "@/utils/cn";
import { formatNumber, toDateInput } from "@/utils/format";
import { downloadCSV } from "@/utils/helpers";
import { LowStockAlerts } from "./LowStockAlerts";
import { StockAdjustForm } from "./StockAdjustForm";
import { StockHistoryTable } from "./StockHistoryTable";
import { STOCK_STATUS_OPTIONS, sortSizes, stockStatus, variantTone, type AdjustTarget } from "./stock";
import { ColorMatrix, SizeMatrix } from "./VariantMatrices";

type Tab = "overview" | "size" | "color" | "history" | "alerts";

export function InventoryView() {
  const loading = useSimulatedLoading();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const products = useProductStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const historyCount = useStockHistoryStore((s) => s.items.length);

  const [tab, setTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [target, setTarget] = useState<AdjustTarget | null>(null);
  const [formKey, setFormKey] = useState(0);

  // Deep link: /inventory?product=<id> opens the adjustment dialog for that product.
  const paramProduct = params.get("product");
  const [handledParam, setHandledParam] = useState<string | null>(null);
  if (paramProduct !== handledParam) {
    setHandledParam(paramProduct);
    if (paramProduct && products.some((p) => p.id === paramProduct)) {
      setTarget({ productId: paramProduct });
      setFormKey((k) => k + 1);
      setAdjustOpen(true);
    }
  }

  const openAdjust = (t: AdjustTarget | null) => {
    setTarget(t);
    setFormKey((k) => k + 1);
    setAdjustOpen(true);
  };
  const closeAdjust = () => {
    setAdjustOpen(false);
    if (paramProduct) router.replace(pathname, { scroll: false });
  };

  const categoryName = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => (map[c.id] = c.name));
    return map;
  }, [categories]);

  const summary = useMemo(() => {
    let units = 0;
    let inStock = 0;
    let availableUnits = 0;
    let low = 0;
    let out = 0;
    products.forEach((p) => {
      units += p.stock;
      const s = stockStatus(p);
      if (s === "Out of stock") out += 1;
      else {
        inStock += 1;
        availableUnits += p.stock;
        if (s === "Low stock") low += 1;
      }
    });
    return { units, inStock, availableUnits, low, out };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !`${p.name} ${p.sku} ${categoryName[p.categoryId] ?? ""}`.toLowerCase().includes(q)) return false;
      if (category && p.categoryId !== category) return false;
      if (status && stockStatus(p) !== status) return false;
      return true;
    });
  }, [products, search, category, status, categoryName]);

  const exportCSV = () => {
    const rows = filtered.map((p) => ({
      Product: p.name,
      SKU: p.sku,
      Category: categoryName[p.categoryId] ?? "",
      "Total Stock": p.stock,
      Status: stockStatus(p),
      "Low Stock Threshold": p.lowStockThreshold,
      "Size Breakdown": sortSizes(p.sizes)
        .map((s) => `${s}:${p.sizeStock[s] ?? 0}`)
        .join(" | "),
      "Color Breakdown": p.colors.map((c) => `${c.name}:${p.colorStock[c.name] ?? 0}`).join(" | "),
    }));
    if (downloadCSV(`tiptoe-inventory-${toDateInput(new Date())}`, rows)) {
      toast.success("Inventory exported", `${rows.length} products saved to CSV.`);
    } else {
      toast.warning("Nothing to export", "No products match the current filters.");
    }
  };

  const hasFilters = Boolean(search || category || status);
  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setStatus("");
  };

  const columns: Column<Product>[] = [
    {
      key: "product",
      header: "Product",
      sortValue: (p) => p.name,
      cell: (p) => (
        <div className="flex items-center gap-3">
          <Img src={p.thumbnail} alt={p.name} className="h-11 w-11 shrink-0 rounded-xl border border-line" />
          <div className="min-w-0">
            <Link href={`/products/${p.id}`} className="block max-w-56 truncate font-medium text-fg hover:text-accent">
              {p.name}
            </Link>
            <p className="font-mono text-[11px] text-subtle">{p.sku}</p>
          </div>
        </div>
      ),
    },
    { key: "category", header: "Category", sortValue: (p) => categoryName[p.categoryId] ?? "", cell: (p) => <span className="text-sm text-muted">{categoryName[p.categoryId] ?? "—"}</span> },
    {
      key: "stock",
      header: "Total",
      align: "right",
      sortValue: (p) => p.stock,
      cell: (p) => (
        <span className={cn("text-base font-semibold tabular-nums", p.stock === 0 ? "text-danger" : p.stock <= p.lowStockThreshold ? "text-warning" : "text-fg")}>
          {p.stock}
        </span>
      ),
    },
    {
      key: "sizes",
      header: "Size breakdown",
      cell: (p) =>
        p.sizes.length === 0 ? (
          <button
            type="button"
            onClick={() => openAdjust({ productId: p.id, variantKind: "total" })}
            className="cursor-pointer rounded-md border border-line bg-bg/60 px-2 py-0.5 text-[11px] text-muted transition-colors hover:border-accent/60 hover:text-fg"
          >
            Total stock
          </button>
        ) : (
          <div className="flex max-w-xs flex-wrap gap-1">
            {sortSizes(p.sizes).map((s) => {
              const qty = p.sizeStock[s] ?? 0;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => openAdjust({ productId: p.id, variantKind: "size", variantKey: s })}
                  title={`Size ${s}: ${qty} units`}
                  className={cn("cursor-pointer rounded-md border px-1.5 py-0.5 text-[10px] tabular-nums transition-colors hover:border-accent/60", variantTone(qty))}
                >
                  <span className="text-subtle">{s}</span> <span className="font-semibold">{qty}</span>
                </button>
              );
            })}
          </div>
        ),
    },
    { key: "status", header: "Status", sortValue: (p) => p.stock, cell: (p) => <StatusBadge status={stockStatus(p)} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (p) => (
        <Button size="sm" variant="secondary" icon={<SlidersHorizontal className="h-3.5 w-3.5" />} onClick={() => openAdjust({ productId: p.id })}>
          Adjust
        </Button>
      ),
    },
  ];

  const showFilters = tab !== "history";

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Track stock levels by size and colour, adjust quantities and review every movement."
        actions={
          <>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCSV}>
              Export CSV
            </Button>
            <Button icon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => openAdjust(null)}>
              Adjust Stock
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Total Stock" value={formatNumber(summary.units)} icon={<Boxes />} tone="accent" highlight hint={`across ${products.length} products`} />
        <StatCard
          index={1}
          label="Available"
          value={`${summary.inStock} products`}
          icon={<PackageCheck />}
          tone="success"
          hint={`${formatNumber(summary.availableUnits)} sellable units`}
        />
        <StatCard
          index={2}
          label="Low Stock"
          value={summary.low}
          icon={<AlertTriangle />}
          tone="warning"
          hint="at or below threshold"
        />
        <StatCard index={3} label="Out of Stock" value={summary.out} icon={<PackageX />} tone="danger" hint="need restocking now" />
      </div>

      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "overview", label: "Stock Overview", icon: <Layers /> },
            { value: "size", label: "Size-wise", icon: <Ruler /> },
            { value: "color", label: "Color-wise", icon: <Palette /> },
            { value: "history", label: "Stock History", icon: <History />, count: historyCount },
            { value: "alerts", label: "Low Stock Alerts", icon: <AlertTriangle />, count: summary.low + summary.out },
          ]}
        />
      </div>

      {showFilters && (
        <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="w-full sm:w-72">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product, SKU or category…"
              leftIcon={<Search />}
              aria-label="Search inventory"
              rightSlot={
                search ? (
                  <button type="button" onClick={() => setSearch("")} className="rounded p-1 text-subtle hover:text-fg" aria-label="Clear search">
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : undefined
              }
            />
          </div>
          <div className="sm:w-48">
            <Select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="All categories"
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>
          {tab !== "alerts" && (
            <div className="sm:w-44">
              <Select aria-label="Filter by stock status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All stock levels" options={STOCK_STATUS_OPTIONS} />
            </div>
          )}
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
          <p className="text-xs text-subtle sm:ml-auto">
            {filtered.length} of {products.length} products
          </p>
        </div>
      )}

      {tab === "overview" && (
        <DataTable
          data={filtered}
          columns={columns}
          loading={loading}
          initialSort={{ key: "stock", dir: "asc" }}
          empty={{ title: "No products in inventory", description: "Add products to start tracking stock.", icon: <Boxes /> }}
        />
      )}
      {tab === "size" && <SizeMatrix products={filtered} loading={loading} onAdjust={openAdjust} />}
      {tab === "color" && <ColorMatrix products={filtered} loading={loading} onAdjust={openAdjust} />}
      {tab === "history" && <StockHistoryTable loading={loading} />}
      {tab === "alerts" && <LowStockAlerts products={filtered} categories={categories} loading={loading} onAdjust={openAdjust} />}

      <Modal open={adjustOpen} onClose={closeAdjust} title="Stock adjustment" description="Add, remove or set stock for a specific size or colour." size="lg">
        <StockAdjustForm key={formKey} target={target} onDone={closeAdjust} />
      </Modal>
    </div>
  );
}
