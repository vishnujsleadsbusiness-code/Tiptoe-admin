"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { logActivity } from "@/store/actions";
import { useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Product } from "@/types";
import { uid } from "@/utils/helpers";

export type StockLevel = "in" | "low" | "out";

export function stockLevel(p: Pick<Product, "stock" | "lowStockThreshold">): StockLevel {
  if (p.stock <= 0) return "out";
  if (p.stock <= p.lowStockThreshold) return "low";
  return "in";
}

export const STOCK_LABEL: Record<StockLevel, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
};

/** Profit on one pair at today’s selling price, before GST. */
export const unitProfit = (p: Pick<Product, "price" | "discountPrice" | "costPrice">) => (p.discountPrice ?? p.price) - (p.costPrice ?? 0);

/** Profit as a share of the selling price, in %. */
export function unitMargin(p: Pick<Product, "price" | "discountPrice" | "costPrice">) {
  const selling = p.discountPrice ?? p.price;
  return selling > 0 ? (unitProfit(p) / selling) * 100 : 0;
}

/** Builds a unique SKU by appending -C1, -C2… */
export function uniqueSku(base: string, existing: Product[]) {
  const taken = new Set(existing.map((p) => p.sku.toUpperCase()));
  let n = 1;
  let sku = `${base}-C${n}`;
  while (taken.has(sku.toUpperCase())) sku = `${base}-C${++n}`;
  return sku;
}

export function duplicateProduct(p: Product, existing: Product[]): Product {
  const now = new Date().toISOString();
  const name = `${p.name} (Copy)`;
  return {
    ...p,
    id: uid("prd_"),
    name,
    slug: `${p.slug}-copy-${Math.random().toString(36).slice(2, 6)}`,
    sku: uniqueSku(p.sku, existing),
    status: "published", // phase 1: drafts removed (was "draft")
    active: false, // the copy stays off the POS until it is edited and switched on
    sold: 0,
    featured: false,
    bestSeller: false,
    createdAt: now,
    updatedAt: now,
  };
}

/** Shared product actions used by list and detail pages. */
export function useProductActions() {
  const router = useRouter();
  const add = useProductStore((s) => s.add);
  const update = useProductStore((s) => s.update);
  const remove = useProductStore((s) => s.remove);

  const duplicate = useCallback(
    (p: Product, navigate = false) => {
      const copy = duplicateProduct(p, useProductStore.getState().items);
      add(copy);
      logActivity("product", `Product “${p.name}” duplicated`);
      toast.success("Product duplicated", `“${copy.name}” is inactive until you turn it on.`);
      if (navigate) router.push(`/products/${copy.id}/edit`);
      return copy;
    },
    [add, router],
  );

  const toggleActive = useCallback(
    (p: Product) => {
      update(p.id, { active: !p.active });
      logActivity("product", `Product “${p.name}” ${p.active ? "deactivated" : "activated"}`);
      toast.success(p.active ? "Product deactivated" : "Product activated", p.name);
    },
    [update],
  );

  const destroy = useCallback(
    (p: Product) => {
      remove(p.id);
      logActivity("product", `Product “${p.name}” deleted`);
      toast.success("Product deleted", p.name);
    },
    [remove],
  );

  return { duplicate, toggleActive, destroy };
}
