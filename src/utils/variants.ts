import type { ColorOption, Product } from "@/types";

/** Stock for each size and colour together: { "8": { Red: 5 }, "9": { Red: 2, Black: 4 } }. */
export type VariantStock = Record<string, Record<string, number>>;

/** True when stock is tracked only as a total (no size-wise or colour-wise stock counts). */
export function isTotalOnlyStock(p: Product) {
  const hasSizeCounts = p.sizes.some((s) => (p.sizeStock[s] ?? 0) > 0);
  const hasColorCounts = p.colors.some((c) => (p.colorStock[c.name] ?? 0) > 0);
  const hasVariantCounts = p.variantStock
    ? Object.values(p.variantStock).some((row) => Object.values(row).some((q) => q > 0))
    : false;
  return !hasSizeCounts && !hasColorCounts && !hasVariantCounts;
}

/** Pairs left in one size + colour (either may be empty when size or colour is optional). */
export function variantQty(p: Product, size: string, color: string) {
  if (!size && !color) return p.stock;
  if (size && color) {
    if (p.variantStock && Object.keys(p.variantStock[size] ?? {}).length > 0) {
      return p.variantStock[size]?.[color] ?? 0;
    }
    const sz = p.sizeStock[size] ?? 0;
    const cl = p.colorStock[color] ?? 0;
    if (sz === 0 && cl === 0 && p.stock > 0 && isTotalOnlyStock(p)) return p.stock;
    return Math.min(sz, cl);
  }
  if (size) {
    const sz = p.sizeStock[size] ?? 0;
    if (sz === 0 && p.stock > 0 && isTotalOnlyStock(p)) return p.stock;
    return sz;
  }
  const cl = p.colorStock[color] ?? 0;
  if (cl === 0 && p.stock > 0 && isTotalOnlyStock(p)) return p.stock;
  return cl;
}

/** Colours sold in a size. Older products: every colour of the product. Sizes without colours return []. */
export function colorsForSize(p: Product, size: string): ColorOption[] {
  if (!p.variantStock) return p.colors;
  const map = p.variantStock[size] ?? {};
  return p.colors.filter((c) => c.name in map);
}

/** Human-readable variant label when size and/or colour are optional. */
export function formatVariant(size?: string, color?: string, sep = " · ") {
  const parts: string[] = [];
  if (size) parts.push(`Size ${size}`);
  if (color) parts.push(color);
  return parts.join(sep);
}

/** Size totals, colour totals and total stock worked out from the size + colour counts. */
export function rollUp(
  vs: VariantStock,
  sizes: string[],
  colors: string[],
  directSizeStock?: Record<string, number>,
) {
  const sizeStock: Record<string, number> = {};
  const colorStock: Record<string, number> = Object.fromEntries(colors.map((c) => [c, 0]));
  for (const s of sizes) {
    const entries = Object.entries(vs[s] ?? {});
    if (entries.length > 0) {
      let total = 0;
      for (const [c, q] of entries) {
        total += q;
        colorStock[c] = (colorStock[c] ?? 0) + q;
      }
      sizeStock[s] = total;
    } else {
      sizeStock[s] = directSizeStock?.[s] ?? 0;
    }
  }
  return { sizeStock, colorStock, stock: Object.values(sizeStock).reduce((a, b) => a + b, 0) };
}

/**
 * Size + colour counts for an older product that only kept size totals and colour totals.
 * Each size is filled colour by colour, so both totals are kept when they agree.
 * A size with no stock gets every colour at 0.
 */
export function splitLegacy(sizes: string[], colors: string[], sizeStock: Record<string, number>, colorStock: Record<string, number>): VariantStock {
  const left: Record<string, number> = Object.fromEntries(colors.map((c) => [c, colorStock[c] ?? 0]));
  const out: VariantStock = {};
  for (const s of sizes) {
    const row: Record<string, number> = {};
    let need = sizeStock[s] ?? 0;
    for (const c of colors) {
      const take = Math.min(need, left[c] ?? 0);
      if (take > 0) {
        row[c] = take;
        left[c] -= take;
        need -= take;
      }
    }
    if (need > 0 && colors[0]) row[colors[0]] = (row[colors[0]] ?? 0) + need;
    if (!Object.keys(row).length) for (const c of colors) row[c] = 0;
    out[s] = row;
  }
  return out;
}
