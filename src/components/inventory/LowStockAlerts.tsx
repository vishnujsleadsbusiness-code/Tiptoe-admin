"use client";

import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, PackagePlus, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Button, EmptyState, Img, Skeleton, StatusBadge } from "@/components/ui";
import { colorsForSize, isTotalOnlyStock } from "@/utils/variants";
import { adjustStockMany } from "@/store/actions"; // was adjustStock (one size per call)
import { toast } from "@/store/ui";
import type { Category, Product } from "@/types";
import { cn } from "@/utils/cn";
import { sortSizes, stockStatus, type AdjustTarget } from "./stock";

interface LowStockAlertsProps {
  products: Product[];
  categories: Category[];
  loading?: boolean;
  onAdjust: (t: AdjustTarget) => void;
}

export function LowStockAlerts({ products, categories, loading, onAdjust }: LowStockAlertsProps) {
  const alerts = useMemo(
    () => products.filter((p) => p.stock <= p.lowStockThreshold).sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name)),
    [products],
  );

  const restock = async (p: Product, qty: number) => {
    const sizes = sortSizes(p.sizes);
    const totalOnly = (!sizes.length && !p.colors.length) || (isTotalOnlyStock(p) && p.stock > 0);
    if (totalOnly) {
      const res = await adjustStockMany([
        { productId: p.id, variantKind: "total", variantKey: "", type: "add", quantity: qty, reason: "Quick restock from low-stock alerts" },
      ]);
      if (!res.ok) return toast.error("Restock failed", res.error);
      toast.success("Restocked", `${p.name}: +${qty} units added to total stock.`);
      return;
    }
    if (!sizes.length && p.colors.length > 0) {
      const res = await adjustStockMany(
        p.colors.map((c) => ({ productId: p.id, variantKind: "color" as const, variantKey: c.name, type: "add" as const, quantity: qty, reason: "Quick restock from low-stock alerts" })),
      );
      if (!res.ok) return toast.error("Restock failed", res.error);
      toast.success("Restocked", `${p.name}: +${qty} units across ${p.colors.length} colours (+${qty * p.colors.length} total).`);
      return;
    }
    const res = await adjustStockMany(
      sizes.map((s) => {
        const sizeColors = p.variantStock ? colorsForSize(p, s) : [];
        return {
          productId: p.id,
          variantKind: "size" as const,
          variantKey: s,
          color: sizeColors[0]?.name,
          type: "add" as const,
          quantity: qty,
          reason: "Quick restock from low-stock alerts",
        };
      }),
    );
    if (!res.ok) {
      toast.error("Restock failed", res.error);
      return;
    }
    toast.success("Restocked", `${p.name}: +${qty} units across ${sizes.length} sizes (+${qty * sizes.length} total).`);
  };

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (!alerts.length) {
    return (
      <div className="rounded-2xl border border-line bg-card">
        <EmptyState
          icon={<CheckCircle2 />}
          title="All stock levels are healthy"
          description="No products are at or below their low-stock threshold right now."
        />
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {alerts.map((p, i) => {
        const status = stockStatus(p);
        const out = status === "Out of stock";
        const emptySizes = sortSizes(p.sizes).filter((s) => (p.sizeStock[s] ?? 0) === 0);
        const pct = Math.min(100, (p.stock / Math.max(1, p.lowStockThreshold)) * 100);
        return (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 10) * 0.04 }}
            className={cn("rounded-2xl border bg-card p-5", out ? "border-danger/30" : "border-warning/30")}
          >
            <div className="flex items-start gap-4">
              <Img src={p.thumbnail} alt={p.name} className="h-16 w-16 shrink-0 rounded-xl border border-line" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/products/${p.id}`} className="block truncate font-semibold text-fg hover:text-accent">
                      {p.name}
                    </Link>
                    <p className="truncate text-xs text-subtle">
                      {p.sku} · {categories.find((c) => c.id === p.categoryId)?.name ?? "Uncategorised"}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-muted">
                      <span className={cn("font-semibold", out ? "text-danger" : "text-warning")}>{p.stock}</span> units left
                    </span>
                    <span className="text-subtle">Threshold {p.lowStockThreshold}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-card-2">
                    <div className={cn("h-full rounded-full", out ? "bg-danger" : "bg-warning")} style={{ width: `${Math.max(pct, 3)}%` }} />
                  </div>
                </div>
                {emptySizes.length > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-subtle">
                    <AlertTriangle className="h-3 w-3 text-danger" />
                    Sold out in size{emptySizes.length > 1 ? "s" : ""} {emptySizes.join(", ")}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              {(() => {
                const unitLabel =
                  (!p.sizes.length && !p.colors.length) || (isTotalOnlyStock(p) && p.stock > 0)
                    ? ""
                    : p.sizes.length > 0
                      ? " / size"
                      : " / colour";
                return (
                  <>
                    <Button size="sm" variant="success" icon={<PackagePlus className="h-3.5 w-3.5" />} onClick={() => restock(p, 5)}>
                      +5{unitLabel}
                    </Button>
                    <Button size="sm" variant="secondary" icon={<PackagePlus className="h-3.5 w-3.5" />} onClick={() => restock(p, 10)}>
                      +10{unitLabel}
                    </Button>
                  </>
                );
              })()}
              <Button size="sm" variant="ghost" className="ml-auto" icon={<SlidersHorizontal className="h-3.5 w-3.5" />} onClick={() => onAdjust({ productId: p.id })}>
                Custom adjust
              </Button>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
