import { KIDS_SIZE_OPTIONS, SIZE_OPTIONS } from "@/data/constants";
import type { Product } from "@/types";

export type StockStatus = "In stock" | "Low stock" | "Out of stock";

export function stockStatus(p: Pick<Product, "stock" | "lowStockThreshold">): StockStatus {
  if (p.stock <= 0) return "Out of stock";
  if (p.stock <= p.lowStockThreshold) return "Low stock";
  return "In stock";
}

export const STOCK_STATUS_OPTIONS = [
  { label: "In stock", value: "In stock" },
  { label: "Low stock", value: "Low stock" },
  { label: "Out of stock", value: "Out of stock" },
];

const SIZE_ORDER = [...SIZE_OPTIONS, ...KIDS_SIZE_OPTIONS];

export function sortSizes(sizes: string[]) {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b, undefined, { numeric: true });
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

/** Per-variant cell tone: 0 → danger, ≤2 → warning. */
export function variantTone(qty: number) {
  if (qty <= 0) return "bg-danger/15 text-danger border-danger/30";
  if (qty <= 2) return "bg-warning/15 text-warning border-warning/30";
  return "bg-bg/60 text-fg border-line";
}

export interface AdjustTarget {
  productId: string;
  variantKind?: "total" | "size" | "color";
  variantKey?: string;
}
