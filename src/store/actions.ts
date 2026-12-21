/**
 * Cross-store actions: operations that touch several stores at once
 * (e.g. an order status change writes a timeline entry, restocks, logs activity).
 */
import type { ActivityType, AppNotification, Order, OrderStatus, PaymentMethod, StockAdjustmentType } from "@/types";
// import type { ActivityType, AppNotification, Order, OrderItem, OrderStatus, PaymentMethod, PaymentStatus, StockAdjustmentType } from "@/types"; // OrderItem, PaymentStatus: only the previous (commented) versions used them
import { seedCategoryPhoto, seedCostPrice, seedProductPhotos } from "@/data/seed";
// import { formatCurrency } from "@/utils/format"; // only the previous (commented) versions used it
import { api, errorMessage } from "@/lib/api";
import { uid } from "@/utils/helpers";
import { STORAGE_PREFIX } from "./createEntityStore";
import {
  useActivityStore,
  useBannerStore,
  useBrandStore,
  useCategoryStore,
  useCouponStore,
  useCustomerStore,
  useNotificationStore,
  useOrderStore,
  useProductStore,
  useReviewStore,
  useStockHistoryStore,
} from "./entities";
import { useAuthStore } from "./auth";
import { useSettingsStore } from "./settings"; // was also useContentStore (persistSeedData, now switched off)
import { applyChanges, type Changes } from "./sync";
import { toast } from "./ui";

// Activity log is no longer saved in the database: logActivity does nothing now.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function logActivity(type: ActivityType, message: string) {
  // Saved on the server; the server keeps the full log and sends the latest 100.
  // useActivityStore.getState().add({ id: uid("act_"), type, message, createdAt: new Date().toISOString() });
}

// Previous version (worked on this browser's data only):
// export function logActivity(type: ActivityType, message: string) {
//   const store = useActivityStore.getState();
//   store.add({ id: uid("act_"), type, message, createdAt: new Date().toISOString() });
//   // keep the log bounded
//   const items = useActivityStore.getState().items;
//   if (items.length > 60) store.setAll(items.slice(0, 60));
// }

export function pushNotification(n: Omit<AppNotification, "id" | "read" | "createdAt">) {
  useNotificationStore.getState().add({ ...n, id: uid("ntf_"), read: false, createdAt: new Date().toISOString() });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used by the previous (commented) versions; the server names the user now
function actorName() {
  return useAuthStore.getState().user?.name ?? "Admin";
}

/* ---------------- Inventory ---------------- */

export interface StockAdjustment {
  productId: string;
  variantKind: "total" | "size" | "color";
  variantKey: string;
  /** Colour, for products with stock per size + colour (variantKey is then the size). */
  color?: string;
  type: StockAdjustmentType;
  quantity: number;
  reason: string;
}

/** Changes one size or colour count on the server (one transaction with its history line). */
export async function adjustStock(adj: StockAdjustment): Promise<{ ok: true; before: number; after: number } | { ok: false; error: string }> {
  const res = await adjustStockMany([adj]);
  return res.ok ? { ok: true, before: res.results[0]!.before, after: res.results[0]!.after } : res;
}

/** Several stock changes saved together (e.g. restocking every low size of a product). */
export async function adjustStockMany(adjustments: StockAdjustment[]) {
  try {
    const res = await api<{ results: { productId: string; before: number; after: number }[]; changes: Changes }>("POST", "/api/inventory/adjust", { adjustments });
    applyChanges(res.changes);
    return { ok: true as const, results: res.results };
  } catch (e) {
    return { ok: false as const, error: errorMessage(e) };
  }
}

// Previous version (worked on this browser's data only):
// export function adjustStock({ productId, variantKind, variantKey, type, quantity, reason }: StockAdjustment) {
//   const products = useProductStore.getState();
//   const product = products.getById(productId);
//   if (!product) return { ok: false as const, error: "Product not found" };
// 
//   const map = { ...(variantKind === "size" ? product.sizeStock : product.colorStock) };
//   const before = map[variantKey] ?? 0;
//   const after = type === "add" ? before + quantity : type === "remove" ? Math.max(0, before - quantity) : quantity;
//   map[variantKey] = after;
// 
//   const patch =
//     variantKind === "size"
//       ? { sizeStock: map, stock: Object.values(map).reduce((a, b) => a + b, 0) }
//       : { colorStock: map };
//   products.update(productId, patch);
// 
//   useStockHistoryStore.getState().add({
//     id: uid("stk_"),
//     productId,
//     productName: product.name,
//     sku: product.sku,
//     variant: `${variantKind === "size" ? "Size" : "Color"} ${variantKey}`,
//     type,
//     quantity,
//     before,
//     after,
//     reason,
//     by: actorName(),
//     createdAt: new Date().toISOString(),
//   });
// 
//   const delta = after - before;
//   logActivity(
//     "inventory",
//     `Stock ${delta >= 0 ? "increased" : "reduced"} for “${product.name}” (${variantKind} ${variantKey}: ${before} → ${after})`,
//   );
// 
//   const updated = useProductStore.getState().getById(productId);
//   if (updated && updated.stock <= updated.lowStockThreshold) {
//     pushNotification({
//       title: updated.stock === 0 ? "Out of stock" : "Low stock alert",
//       message: `${updated.name} has ${updated.stock} units left`,
//       type: updated.stock === 0 ? "danger" : "warning",
//       href: `/inventory?product=${updated.id}`,
//     });
//   }
//   return { ok: true as const, before, after };
// }

/* ---------------- Orders ---------------- */

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the server writes these notes now (kept for reference)
const STATUS_NOTES: Record<OrderStatus, string> = {
  Pending: "Order marked as pending",
  Confirmed: "Order confirmed by admin",
  Processing: "Order is being packed",
  Shipped: "Shipment handed to courier partner",
  "Out for Delivery": "Out for delivery",
  Delivered: "Delivered to customer",
  Cancelled: "Order cancelled by admin",
  Returned: "Return received and processed",
};

/** Changes an order's status on the server; cancelled or returned orders put their pairs back in stock. */
export async function updateOrderStatus(orderId: string, status: OrderStatus, note?: string): Promise<boolean> {
  const order = useOrderStore.getState().getById(orderId);
  if (!order || order.status === status) return false;
  try {
    const res = await api<{ changed: boolean; changes: Changes }>("POST", `/api/orders/${encodeURIComponent(orderId)}/status`, { status, note });
    applyChanges(res.changes);
    return res.changed;
  } catch (e) {
    toast.error("Couldn't update the order", errorMessage(e));
    return false;
  }
}

// Previous version (worked on this browser's data only):
// export function updateOrderStatus(orderId: string, status: OrderStatus, note?: string) {
//   const orders = useOrderStore.getState();
//   const order = orders.getById(orderId);
//   if (!order || order.status === status) return false;
// 
//   let paymentStatus: PaymentStatus = order.paymentStatus;
//   if (status === "Delivered" && order.paymentMethod === "COD") paymentStatus = "Paid";
//   if (status === "Cancelled") paymentStatus = order.paymentStatus === "Paid" ? "Refunded" : "Failed";
//   if (status === "Returned") paymentStatus = "Refunded";
// 
//   orders.update(orderId, {
//     status,
//     paymentStatus,
//     timeline: [...order.timeline, { status, date: new Date().toISOString(), note: note?.trim() || STATUS_NOTES[status] }],
//   });
// 
//   // Restock items when an order is cancelled or returned.
//   if ((status === "Cancelled" || status === "Returned") && order.status !== "Cancelled" && order.status !== "Returned") {
//     order.items.forEach((it) => {
//       const p = useProductStore.getState().getById(it.productId);
//       if (p && p.sizes.includes(it.size)) {
//         adjustStock({
//           productId: it.productId,
//           variantKind: "size",
//           variantKey: it.size,
//           type: "add",
//           quantity: it.quantity,
//           reason: `Restocked from ${status.toLowerCase()} order ${order.number}`,
//         });
//       }
//     });
//   }
// 
//   logActivity("order", `Order ${order.number} status changed to ${status}`);
//   return true;
// }

/* ---------------- Point of sale ---------------- */

export interface PosSaleInput {
  lines: { productId: string; size: string; color: string; quantity: number; unitPrice: number }[];
  customer: { id: string; name: string; email: string; phone: string };
  subtotal: number;
  discount: number;
  couponCode?: string;
  tax: number;
  total: number;
  roundOff: number;
  /** Bill-level GST % chosen on the POS. */
  gstRate?: number;
  paymentMethod: PaymentMethod;
  tendered?: number;
  reference?: string;
  note?: string;
}

export function nextOrderNumber() {
  const max = useOrderStore
    .getState()
    .items.reduce((m, o) => Math.max(m, Number(/(\d+)$/.exec(o.number)?.[1] ?? 0)), 10000);
  return `SV-${max + 1}`;
}

/**
 * Rings up an in-store sale on the server: it re-checks stock, gives the next bill number, saves the
 * paid order (channel "pos"), deducts size and colour stock, writes stock history, counts coupon use
 * and logs activity, all in one transaction. Returns the new order, or why it could not be saved.
 */
export async function completePosSale(input: PosSaleInput): Promise<{ ok: true; order: Order } | { ok: false; error: string }> {
  if (!input.lines.length) return { ok: false, error: "The cart is empty" };
  try {
    const res = await api<{ order: Order; changes: Changes }>("POST", "/api/pos/sales", input);
    applyChanges(res.changes);
    return { ok: true, order: res.order };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/**
 * Edits an existing POS sale on the server: reconciles stock deltas, updates customer, items,
 * totals, payment method/balance and notes in one transaction.
 */
export async function updatePosSale(orderId: string, input: PosSaleInput): Promise<{ ok: true; order: Order } | { ok: false; error: string }> {
  if (!input.lines.length) return { ok: false, error: "At least one item is required" };
  try {
    const res = await api<{ order: Order; changes: Changes }>("PATCH", `/api/pos/sales/${encodeURIComponent(orderId)}`, input);
    applyChanges(res.changes);
    return { ok: true, order: res.order };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

// Previous version (worked on this browser's data only):
// /**
//  * Rings up an in-store sale: re-checks stock against the latest data, creates a paid, delivered
//  * order (channel "pos"), deducts size and colour stock, records stock history, counts coupon use,
//  * and logs activity. Returns the new order, or an error if stock changed since the item was added.
//  */
// export function completePosSale(input: PosSaleInput): { ok: true; order: Order } | { ok: false; error: string } {
//   const products = useProductStore.getState();
//   if (!input.lines.length) return { ok: false, error: "The cart is empty" };
// 
//   // Part payment: cash below the total leaves a balance, which needs a saved customer to owe it.
//   const paid = input.tendered !== undefined ? Math.max(0, Math.min(input.tendered, input.total)) : input.total;
//   const balance = Math.round((input.total - paid) * 100) / 100;
//   if (balance > 0 && !useCustomerStore.getState().getById(input.customer.id)) {
//     return { ok: false, error: "Attach a customer to keep a pending balance" };
//   }
// 
//   // 1) Validate stock across all lines (lines can share a size or a colour).
//   const need = new Map<string, { size: Map<string, number>; color: Map<string, number> }>();
//   for (const l of input.lines) {
//     const n = need.get(l.productId) ?? { size: new Map(), color: new Map() };
//     n.size.set(l.size, (n.size.get(l.size) ?? 0) + l.quantity);
//     n.color.set(l.color, (n.color.get(l.color) ?? 0) + l.quantity);
//     need.set(l.productId, n);
//   }
//   for (const [pid, n] of need) {
//     const p = products.getById(pid);
//     if (!p) return { ok: false, error: "A product in the cart no longer exists" };
//     for (const [size, q] of n.size) if ((p.sizeStock[size] ?? 0) < q) return { ok: false, error: `Only ${p.sizeStock[size] ?? 0} left of ${p.name} in size ${size}` };
//     for (const [color, q] of n.color) if ((p.colorStock[color] ?? 0) < q) return { ok: false, error: `Only ${p.colorStock[color] ?? 0} left of ${p.name} in ${color}` };
//   }
// 
//   const now = new Date().toISOString();
//   const number = nextOrderNumber();
//   const settings = useSettingsStore.getState().settings;
//   const cashier = actorName();
// 
//   // 2) Deduct stock, one update per product.
//   for (const [pid, n] of need) {
//     const p = products.getById(pid)!;
//     const sizeStock = { ...p.sizeStock };
//     const colorStock = { ...p.colorStock };
//     let units = 0;
//     for (const [size, q] of n.size) {
//       const before = sizeStock[size] ?? 0;
//       sizeStock[size] = before - q;
//       units += q;
//       useStockHistoryStore.getState().add({
//         id: uid("stk_"),
//         productId: pid,
//         productName: p.name,
//         sku: p.sku,
//         variant: `Size ${size}`,
//         type: "remove",
//         quantity: q,
//         before,
//         after: sizeStock[size],
//         reason: `POS sale ${number}`,
//         by: cashier,
//         createdAt: now,
//       });
//     }
//     for (const [color, q] of n.color) colorStock[color] = Math.max(0, (colorStock[color] ?? 0) - q);
//     const stock = Object.values(sizeStock).reduce((a, b) => a + b, 0);
//     products.update(pid, { sizeStock, colorStock, stock, sold: p.sold + units });
//     if (stock <= p.lowStockThreshold) {
//       pushNotification({
//         title: stock === 0 ? "Out of stock" : "Low stock alert",
//         message: `${p.name} has ${stock} units left after a store sale`,
//         type: stock === 0 ? "danger" : "warning",
//         href: `/inventory?product=${pid}`,
//       });
//     }
//   }
// 
//   // 3) Coupon usage.
//   if (input.couponCode) {
//     const coupon = useCouponStore.getState().items.find((c) => c.code === input.couponCode);
//     if (coupon) useCouponStore.getState().update(coupon.id, { usedCount: coupon.usedCount + 1 });
//   }
// 
//   // 4) The order itself.
//   const items: OrderItem[] = input.lines.map((l) => {
//     const p = products.getById(l.productId)!;
//     return { productId: p.id, name: p.name, sku: p.sku, image: p.thumbnail, size: l.size, color: l.color, quantity: l.quantity, price: l.unitPrice, cost: p.costPrice };
//   });
//   const order: Order = {
//     id: uid("ord_"),
//     number,
//     customerId: input.customer.id,
//     customerName: input.customer.name,
//     customerEmail: input.customer.email,
//     customerPhone: input.customer.phone,
//     shippingAddress: { line1: `In-store purchase · ${settings.store.name}`, city: "", state: "", pincode: "", country: "India" },
//     items,
//     subtotal: input.subtotal,
//     discount: input.discount,
//     tax: input.tax,
//     shipping: 0,
//     total: input.total,
//     couponCode: input.couponCode,
//     paymentMethod: input.paymentMethod,
//     paymentStatus: balance > 0 ? "Pending" : "Paid",
//     status: "Delivered",
//     timeline: [
//       {
//         status: "Delivered",
//         date: now,
//         note: `Sold in store (POS) by ${cashier}${balance > 0 ? ` · ${formatCurrency(paid)} paid, ${formatCurrency(balance)} pending` : ""}`,
//       },
//     ],
//     notes: input.note?.trim() || undefined,
//     channel: "pos",
//     pos: {
//       cashier,
//       tendered: input.tendered,
//       change: input.tendered !== undefined ? Math.max(0, Math.round((input.tendered - input.total) * 100) / 100) : undefined,
//       reference: input.reference?.trim() || undefined,
//       roundOff: input.roundOff || undefined,
//       gstRate: input.gstRate,
//       paid: balance > 0 ? paid : undefined,
//       balance: balance > 0 ? balance : undefined,
//     },
//     createdAt: now,
//   };
//   useOrderStore.getState().add(order);
//   logActivity(
//     "order",
//     `POS sale ${number} · ${items.reduce((a, i) => a + i.quantity, 0)} items paid by ${input.paymentMethod}${balance > 0 ? ` · ${formatCurrency(balance)} pending from ${input.customer.name}` : ""}`,
//   );
//   return { ok: true, order };
// }

/**
 * Collects a payment against a customer's pending balance on the server. The amount is applied to the
 * oldest pending sales first; each sale's payment status turns "Paid" once its balance reaches zero.
 */
export async function collectBalance(
  customerId: string,
  amount: number,
  method: PaymentMethod,
  reference?: string,
): Promise<{ ok: true; applied: number; remaining: number; settled: number } | { ok: false; error: string }> {
  try {
    const res = await api<{ applied: number; remaining: number; settled: number; changes: Changes }>(
      "POST",
      `/api/customers/${encodeURIComponent(customerId)}/collect`,
      { amount, method, reference },
    );
    applyChanges(res.changes);
    return { ok: true, applied: res.applied, remaining: res.remaining, settled: res.settled };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

// Previous version (worked on this browser's data only):
// /**
//  * Collects a payment against a customer's pending balance. The amount is applied to the oldest
//  * pending sales first; each sale's payment status turns "Paid" once its balance reaches zero.
//  */
// export function collectBalance(
//   customerId: string,
//   amount: number,
//   method: PaymentMethod,
//   reference?: string,
// ): { ok: true; applied: number; remaining: number; settled: number } | { ok: false; error: string } {
//   const round2 = (n: number) => Math.round(n * 100) / 100;
//   const pending = useOrderStore
//     .getState()
//     .items.filter((o) => o.customerId === customerId && o.status !== "Cancelled" && o.status !== "Returned" && (o.pos?.balance ?? 0) > 0)
//     .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
//   const owed = round2(pending.reduce((a, o) => a + (o.pos?.balance ?? 0), 0));
//   if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Enter an amount above zero" };
//   if (owed <= 0) return { ok: false, error: "Nothing is pending for this customer" };
//   if (round2(amount) > owed) return { ok: false, error: `Only ${formatCurrency(owed)} is pending` };
// 
//   const now = new Date().toISOString();
//   const by = actorName();
//   let left = round2(amount);
//   let settled = 0;
//   for (const o of pending) {
//     if (left <= 0) break;
//     const bal = o.pos!.balance!;
//     const take = round2(Math.min(bal, left));
//     left = round2(left - take);
//     const newBal = round2(bal - take);
//     if (newBal <= 0) settled += 1;
//     useOrderStore.getState().update(o.id, {
//       paymentStatus: newBal > 0 ? "Pending" : "Paid",
//       pos: {
//         ...o.pos!,
//         paid: round2((o.pos!.paid ?? o.total - bal) + take),
//         balance: newBal > 0 ? newBal : 0,
//         collections: [...(o.pos!.collections ?? []), { amount: take, method, reference: reference?.trim() || undefined, by, at: now }],
//       },
//       updatedAt: now,
//     });
//   }
//   const customer = useCustomerStore.getState().getById(customerId);
//   const remaining = round2(owed - amount);
//   logActivity("order", `Collected ${formatCurrency(amount)} by ${method} from ${customer?.name ?? "customer"}${remaining > 0 ? ` · ${formatCurrency(remaining)} still pending` : " · balance cleared"}`);
//   return { ok: true, applied: round2(amount), remaining, settled };
// }

/* ---------------- Demo data ---------------- */

/** No longer needed: store data lives on the server, not in this browser. Kept so older imports still work. */
export function persistSeedData() {}

// Previous version:
// /**
//  * Zustand only writes a persisted store after its first change. Write every seeded
//  * store once on first load so the whole dataset is fixed in LocalStorage from day one.
//  */
// export function persistSeedData() {
//   const stores = [
//     useProductStore,
//     useCategoryStore,
//     useBrandStore,
//     useOrderStore,
//     useCustomerStore,
//     useCouponStore,
//     useBannerStore,
//     useReviewStore,
//     useStockHistoryStore,
//     useActivityStore,
//     useNotificationStore,
//     useSettingsStore,
//     useContentStore,
//   ];
//   for (const store of stores) {
//     const name = store.persist.getOptions().name;
//     // An empty partial update leaves state untouched but triggers the persist write.
//     if (name && localStorage.getItem(name) === null) (store.setState as (partial: object) => void)({});
//   }
// }

/**
 * One-time upgrade for data saved before every product had its own photo:
 * swaps legacy seeded tokens (art:shoe:p:variant:view) for per-product ones.
 * User-uploaded images and edited tokens are left untouched.
 */
export function upgradeLegacyPhotos() {
  const legacy = (t: string | undefined, palette: number, variant: string) =>
    !!t && new RegExp(`^art:shoe:${palette}:${variant}:\\d+$`).test(t);

  const products = useProductStore.getState().items;
  let changed = false;
  const nextProducts = products.map((p) => {
    const m = /^prd_(\d+)$/.exec(p.id);
    const seed = m ? seedProductPhotos(Number(m[1]) - 1) : null;
    if (!seed || !legacy(p.thumbnail, seed.palette, seed.variant)) return p;
    changed = true;
    return {
      ...p,
      thumbnail: seed.thumbnail,
      images: p.images.map((img, i) => (legacy(img, seed.palette, seed.variant) ? (seed.images[i] ?? img) : img)),
    };
  });
  if (changed) useProductStore.setState({ items: nextProducts });

  const categories = useCategoryStore.getState().items;
  let catChanged = false;
  const nextCategories = categories.map((c) => {
    const m = /^cat_(\d+)$/.exec(c.id);
    const seed = m ? seedCategoryPhoto(Number(m[1]) - 1) : null;
    if (!seed || !legacy(c.image, seed.palette, seed.variant)) return c;
    catChanged = true;
    return { ...c, image: seed.image };
  });
  if (catChanged) useCategoryStore.setState({ items: nextCategories });

  // Order line items copy the product thumbnail at purchase time.
  const thumbs = new Map(useProductStore.getState().items.map((p) => [p.id, p.thumbnail]));
  const orders = useOrderStore.getState().items;
  let ordChanged = false;
  const nextOrders = orders.map((o) => {
    let touched = false;
    const items = o.items.map((it) => {
      const t = thumbs.get(it.productId);
      if (t && it.image !== t && /^art:shoe:\d+:[a-z]+:\d+$/.test(it.image ?? "")) {
        touched = true;
        return { ...it, image: t };
      }
      return it;
    });
    if (!touched) return o;
    ordChanged = true;
    return { ...o, items };
  });
  if (ordChanged) useOrderStore.setState({ items: nextOrders });
}

/**
 * Fills in original (purchase) prices for data saved before profit tracking existed:
 * products get a cost price, and past order lines get the cost of their product.
 */
/** Phase 1: drafts are removed, so any product saved as a draft becomes published. */
export function upgradeRemoveDrafts() {
  const products = useProductStore.getState().items;
  if (products.some((p) => p.status === "draft")) {
    useProductStore.setState({ items: products.map((p) => (p.status === "draft" ? { ...p, status: "published" } : p)) });
  }
}

export function upgradeCostPrices() {
  const products = useProductStore.getState().items;
  if (products.some((p) => typeof p.costPrice !== "number")) {
    useProductStore.setState({
      items: products.map((p) => {
        if (typeof p.costPrice === "number") return p;
        const m = /^prd_(\d+)$/.exec(p.id);
        return { ...p, costPrice: seedCostPrice(p.price, m ? Number(m[1]) - 1 : p.name.length) };
      }),
    });
  }
  const cost = new Map(useProductStore.getState().items.map((p) => [p.id, p.costPrice]));
  const orders = useOrderStore.getState().items;
  if (orders.some((o) => o.items.some((it) => typeof it.cost !== "number"))) {
    useOrderStore.setState({
      items: orders.map((o) =>
        o.items.some((it) => typeof it.cost !== "number")
          ? { ...o, items: o.items.map((it) => (typeof it.cost === "number" ? it : { ...it, cost: cost.get(it.productId) ?? Math.round(it.price * 0.55) })) }
          : o,
      ),
    });
  }
}

/**
 * One-time clean-up: removes the old sample (static) data from browsers that saved it,
 * so every list starts empty. Runs once per browser; anything added afterwards is kept.
 */
const SAMPLE_CLEARED_KEY = `${STORAGE_PREFIX}sample-data-cleared`;
export function clearSampleData() {
  if (localStorage.getItem(SAMPLE_CLEARED_KEY)) return false;
  for (const store of [
    useProductStore,
    useCategoryStore,
    useBrandStore,
    useOrderStore,
    useCustomerStore,
    useCouponStore,
    useBannerStore,
    useReviewStore,
    useStockHistoryStore,
    useActivityStore,
    useNotificationStore,
  ]) {
    (store.setState as (partial: object) => void)({ items: [] });
  }
  localStorage.setItem(SAMPLE_CLEARED_KEY, new Date().toISOString());
  return true;
}

/** One-time switch to the new default theme (light) for browsers that saved dark before. */
const LIGHT_DEFAULT_KEY = `${STORAGE_PREFIX}light-default`;
export function applyLightDefault() {
  if (localStorage.getItem(LIGHT_DEFAULT_KEY)) return;
  const { settings } = useSettingsStore.getState();
  if (settings.theme.mode !== "light") {
    useSettingsStore.setState({ settings: { ...settings, theme: { ...settings.theme, mode: "light" } } });
  }
  localStorage.setItem(LIGHT_DEFAULT_KEY, "1");
}

/** Deletes all store data on the server (the sign-in account is kept), then reloads. */
export async function resetDemoData() {
  try {
    await api("POST", "/api/admin/reset", { confirm: "RESET" });
    const keep = new Set([`${STORAGE_PREFIX}auth`, `${STORAGE_PREFIX}session-active`, `${STORAGE_PREFIX}settings`]);
    Object.keys(localStorage)
      .filter((k) => k.startsWith(STORAGE_PREFIX) && !keep.has(k))
      .forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  } catch (e) {
    toast.error("Couldn't reset the data", errorMessage(e));
  }
}

// Previous version (worked on this browser's data only):
// export function resetDemoData() {
//   const keep = new Set([`${STORAGE_PREFIX}auth`, `${STORAGE_PREFIX}session-active`]);
//   Object.keys(localStorage)
//     .filter((k) => k.startsWith(STORAGE_PREFIX) && !keep.has(k))
//     .forEach((k) => localStorage.removeItem(k));
//   window.location.reload();
// }

/* ---------------- Notifications ---------------- */

export function markAllNotificationsRead() {
  const store = useNotificationStore.getState();
  const before = store.items;
  store.setAll(before.map((n) => ({ ...n, read: true })));
  api("POST", "/api/notifications/read-all").catch((e) => {
    useNotificationStore.getState().setAll(before);
    toast.error("Couldn't update notifications", errorMessage(e));
  });
}

export function clearNotifications() {
  const before = useNotificationStore.getState().items;
  useNotificationStore.getState().setAll([]);
  api("POST", "/api/notifications/clear").catch((e) => {
    useNotificationStore.getState().setAll(before);
    toast.error("Couldn't clear notifications", errorMessage(e));
  });
}
