import type { ColorOption, Product } from "@/types";

/** Stock for each size and colour together: { "8": { Red: 5 }, "9": { Red: 2, Black: 4 } }. */
export type VariantStock = Record<string, Record<string, number>>;

/** Pairs left in one size + colour. Older products (stock kept per size and per colour separately) use the smaller count. */
export function variantQty(p: Product, size: string, color: string) {
  if (p.variantStock) return p.variantStock[size]?.[color] ?? 0;
  return Math.min(p.sizeStock[size] ?? 0, p.colorStock[color] ?? 0);
}

/** Colours sold in a size. Older products: every colour of the product. */
export function colorsForSize(p: Product, size: string): ColorOption[] {
  if (!p.variantStock) return p.colors;
  const map = p.variantStock[size] ?? {};
  return p.colors.filter((c) => c.name in map);
}

/** Size totals, colour totals and total stock worked out from the size + colour counts. */
export function rollUp(vs: VariantStock, sizes: string[], colors: string[]) {
  const sizeStock: Record<string, number> = {};
  const colorStock: Record<string, number> = Object.fromEntries(colors.map((c) => [c, 0]));
  for (const s of sizes) {
    let total = 0;
    for (const [c, q] of Object.entries(vs[s] ?? {})) {
      total += q;
      colorStock[c] = (colorStock[c] ?? 0) + q;
    }
    sizeStock[s] = total;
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
