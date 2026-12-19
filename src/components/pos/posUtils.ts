import type { Coupon, Product, StoreSettings } from "@/types";
import { isTotalOnlyStock } from "@/utils/variants";

export interface CartLine {
  id: string;
  productId: string;
  size: string;
  color: string;
  quantity: number;
}

export type CartDiscount =
  | { kind: "none" }
  | { kind: "percent"; value: number }
  | { kind: "fixed"; value: number }
  | { kind: "coupon"; code: string };

export const WALK_IN_ID = "walk-in";

/** Selling price used at the till: the sale price when one is set. */
export const unitPrice = (p: Product) => p.discountPrice ?? p.price;

export const lineKey = (productId: string, size: string, color: string) => `${productId}__${size}__${color}`;

/** Units still sellable for a size/colour (or whole product when size/colour are optional), after what is already in the cart. */
export function availableFor(product: Product, size: string, color: string, lines: CartLine[], ignoreLineId?: string) {
  // Total-only stock (no sizes/colours, or all variant counts are 0 while stock > 0): shared pool.
  if ((!size && !color) || isTotalOnlyStock(product)) {
    let used = 0;
    for (const l of lines) if (l.productId === product.id && l.id !== ignoreLineId) used += l.quantity;
    return Math.max(0, product.stock - used);
  }
  // Stock per size + colour: only that size + colour counts (e.g. size 8 has Red only).
  if (size && color && product.variantStock && Object.keys(product.variantStock[size] ?? {}).length > 0) {
    let used = 0;
    for (const l of lines) if (l.productId === product.id && l.id !== ignoreLineId && l.size === size && l.color === color) used += l.quantity;
    return Math.max(0, (product.variantStock[size]?.[color] ?? 0) - used);
  }
  if (size && !color) {
    let used = 0;
    for (const l of lines) if (l.productId === product.id && l.id !== ignoreLineId && l.size === size) used += l.quantity;
    return Math.max(0, (product.sizeStock[size] ?? 0) - used);
  }
  if (!size && color) {
    let used = 0;
    for (const l of lines) if (l.productId === product.id && l.id !== ignoreLineId && l.color === color) used += l.quantity;
    return Math.max(0, (product.colorStock[color] ?? 0) - used);
  }
  const sizeLeft = product.sizeStock[size] ?? 0;
  const colorLeft = product.colorStock[color] ?? 0;
  let sizeUsed = 0;
  let colorUsed = 0;
  for (const l of lines) {
    if (l.productId !== product.id || l.id === ignoreLineId) continue;
    if (l.size === size) sizeUsed += l.quantity;
    if (l.color === color) colorUsed += l.quantity;
  }
  return Math.max(0, Math.min(sizeLeft - sizeUsed, colorLeft - colorUsed));
}

export const isSellable = (p: Product) => p.active && p.status !== "draft" && p.stock > 0;

export type CouponCheck = { ok: true; coupon: Coupon; amount: number } | { ok: false; error: string };

export function checkCoupon(code: string, coupons: Coupon[], subtotal: number, now = Date.now()): CouponCheck {
  const c = coupons.find((x) => x.code.toUpperCase() === code.trim().toUpperCase());
  if (!c) return { ok: false, error: "Coupon not found" };
  if (!c.active) return { ok: false, error: "Coupon is inactive" };
  if (new Date(c.expiryDate).getTime() < now) return { ok: false, error: "Coupon has expired" };
  if (c.usedCount >= c.usageLimit) return { ok: false, error: "Usage limit reached" };
  if (subtotal < c.minPurchase) return { ok: false, error: `Needs a minimum purchase of ₹${c.minPurchase.toLocaleString("en-IN")}` };
  let amount = c.type === "percentage" ? (subtotal * c.value) / 100 : c.value;
  if (c.type === "percentage" && c.maxDiscount) amount = Math.min(amount, c.maxDiscount);
  return { ok: true, coupon: c, amount: Math.min(round2(amount), subtotal) };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export interface TotalsLine {
  line: CartLine;
  product: Product;
  unit: number;
  amount: number;
}

export interface PosTotals {
  rows: TotalsLine[];
  units: number;
  subtotal: number;
  discount: number;
  discountLabel: string;
  coupon?: Coupon;
  couponError?: string;
  tax: number;
  taxLabel: string;
  taxInclusive: boolean;
  roundOff: number;
  total: number;
}

/**
 * Bill maths. GST uses each product's own rate on its share of the discounted amount.
 * Exclusive tax is added on top; inclusive tax is already inside the price and only shown.
 * The payable total is rounded to the nearest rupee, as Indian tills do.
 */
export function computeTotals(
  lines: CartLine[],
  products: Map<string, Product>,
  discount: CartDiscount,
  coupons: Coupon[],
  tax: StoreSettings["tax"],
  /** Bill-level GST % picked on the POS. When given, it replaces the per-product rates. */
  gstRate?: number,
): PosTotals {
  const rows: TotalsLine[] = [];
  for (const line of lines) {
    const product = products.get(line.productId);
    if (!product) continue;
    const unit = unitPrice(product);
    rows.push({ line, product, unit, amount: round2(unit * line.quantity) });
  }
  const subtotal = round2(rows.reduce((a, r) => a + r.amount, 0));
  const units = rows.reduce((a, r) => a + r.line.quantity, 0);

  let disc = 0;
  let discountLabel = "Discount";
  let coupon: Coupon | undefined;
  let couponError: string | undefined;
  if (discount.kind === "percent") {
    disc = (subtotal * Math.min(100, Math.max(0, discount.value))) / 100;
    discountLabel = `Discount (${discount.value}%)`;
  } else if (discount.kind === "fixed") {
    disc = Math.max(0, discount.value);
  } else if (discount.kind === "coupon") {
    const res = checkCoupon(discount.code, coupons, subtotal);
    if (res.ok) {
      disc = res.amount;
      coupon = res.coupon;
      discountLabel = `Coupon ${res.coupon.code}`;
    } else couponError = res.error;
  }
  disc = round2(Math.min(disc, subtotal));

  if (gstRate !== undefined) {
    // POS GST dropdown: the chosen % of the amount after discount, added on top of the bill.
    const taxable = round2(subtotal - disc);
    const gst = round2((taxable * Math.max(0, gstRate)) / 100);
    const exactBill = round2(taxable + gst);
    const totalBill = Math.round(exactBill);
    return {
      rows,
      units,
      subtotal,
      discount: disc,
      discountLabel,
      coupon,
      couponError,
      tax: gst,
      taxLabel: `GST (${gstRate}%)`,
      taxInclusive: false,
      roundOff: round2(totalBill - exactBill),
      total: totalBill,
    };
  }

  // Per-product GST from Settings (used when no bill-level rate is given).
  let taxAmount = 0;
  if (tax.enabled && subtotal > 0) {
    const ratio = (subtotal - disc) / subtotal;
    for (const r of rows) {
      const base = r.amount * ratio;
      // The product's own GST wins, including 0%. (Was `taxPercent || tax.rate`, which turned 0% into the 18% store default.)
      const rate = (Number.isFinite(r.product.taxPercent) ? r.product.taxPercent : tax.rate) / 100;
      taxAmount += tax.inclusive ? base - base / (1 + rate) : base * rate;
    }
  }
  taxAmount = round2(taxAmount);
  const exact = round2(subtotal - disc + (tax.enabled && !tax.inclusive ? taxAmount : 0));
  const total = Math.round(exact);
  return {
    rows,
    units,
    subtotal,
    discount: disc,
    discountLabel,
    coupon,
    couponError,
    tax: taxAmount,
    taxLabel: tax.label || "Tax",
    taxInclusive: tax.inclusive,
    roundOff: round2(total - exact),
    total,
  };
}

/** Handy cash amounts for the tender keypad: exact, then the next round notes above it. */
export function quickCashAmounts(total: number) {
  const out = new Set<number>([total]);
  for (const step of [100, 500, 1000, 2000]) out.add(Math.ceil(total / step) * step);
  return [...out].filter((v) => v >= total).sort((a, b) => a - b).slice(0, 4);
}
