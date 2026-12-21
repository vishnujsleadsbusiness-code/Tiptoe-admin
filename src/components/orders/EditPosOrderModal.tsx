"use client";

import { Minus, Plus, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { METHODS } from "@/components/pos/CheckoutModal";
import { CustomerPicker } from "@/components/pos/CustomerPicker";
import { ProductSearch } from "@/components/pos/ProductSearch";
import { GST_RATES } from "@/components/pos/SalePanels";
import { VariantPicker } from "@/components/pos/VariantPicker";
import { availableFor, type CartLine, lineKey, round2, unitPrice, WALK_IN_ID } from "@/components/pos/posUtils";
import { Button, ColorDot, Field, Img, Input, Modal, Select } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { matchScanCode } from "@/lib/barcode";
import { updatePosSale } from "@/store/actions";
import { useBrandStore, useCategoryStore, useCustomerStore, useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Order, PaymentMethod, Product } from "@/types";
import { cn } from "@/utils/cn";
import { colorsForSize, formatVariant, isTotalOnlyStock } from "@/utils/variants";

interface Props {
  order: Order | null;
  open: boolean;
  onClose: () => void;
}

interface EditableLine extends CartLine {
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  priceText: string;
}

/**
 * Virtual product copies that temporarily add back the quantities already reserved by `order`.
 * This lets stock checks, ProductSearch and VariantPicker reflect the true max quantity while editing.
 */
function productsWithOrderStock(products: Product[], order: Order): Product[] {
  const byProd = new Map<string, Order["items"]>();
  for (const it of order.items) {
    const list = byProd.get(it.productId) ?? [];
    list.push(it);
    byProd.set(it.productId, list);
  }
  return products.map((p) => {
    const items = byProd.get(p.id);
    if (!items?.length) return p;
    const totalOnly = (!p.sizes.length && !p.colors.length) || (isTotalOnlyStock(p) && p.stock > 0);
    let stock = p.stock;
    const sizeStock = { ...p.sizeStock };
    const colorStock = { ...p.colorStock };
    const variantStock = p.variantStock
      ? Object.fromEntries(Object.entries(p.variantStock).map(([s, row]) => [s, { ...row }]))
      : undefined;

    for (const it of items) {
      stock += it.quantity;
      if (totalOnly) continue;
      if (variantStock && it.size && it.color && Object.keys(variantStock[it.size] ?? {}).length > 0) {
        variantStock[it.size][it.color] = (variantStock[it.size][it.color] ?? 0) + it.quantity;
        sizeStock[it.size] = (sizeStock[it.size] ?? 0) + it.quantity;
        colorStock[it.color] = (colorStock[it.color] ?? 0) + it.quantity;
      } else if (it.size && !it.color) {
        sizeStock[it.size] = (sizeStock[it.size] ?? 0) + it.quantity;
      } else if (!it.size && it.color) {
        colorStock[it.color] = (colorStock[it.color] ?? 0) + it.quantity;
      } else {
        if (it.size) sizeStock[it.size] = (sizeStock[it.size] ?? 0) + it.quantity;
        if (it.color) colorStock[it.color] = (colorStock[it.color] ?? 0) + it.quantity;
      }
    }
    return { ...p, stock, sizeStock, colorStock, variantStock };
  });
}

function cleanDecimal(raw: string) {
  return raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
}

export function EditPosOrderModal({ order, open, onClose }: Props) {
  return (
    <Modal
      open={open && !!order}
      onClose={onClose}
      size="xl"
      title={order ? `Edit POS Order · ${order.number}` : "Edit POS Order"}
      description="Update items, prices, customer, discount, GST, payment method or notes. Inventory adjusts automatically."
    >
      {order && <EditPosOrderBody key={`${order.id}-${order.updatedAt ?? order.createdAt}`} order={order} onClose={onClose} />}
    </Modal>
  );
}

function EditPosOrderBody({ order, onClose }: { order: Order; onClose: () => void }) {
  const fmt = useCurrency();
  const rawProducts = useProductStore((s) => s.items);
  const brands = useBrandStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const customers = useCustomerStore((s) => s.items);

  const products = useMemo(() => productsWithOrderStock(rawProducts, order), [rawProducts, order]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const brandName = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b.name])), [brands]);
  const categoryName = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories]);

  const initialLines = useMemo<EditableLine[]>(() => {
    const merged = new Map<string, EditableLine>();
    for (const it of order.items) {
      const id = lineKey(it.productId, it.size, it.color);
      const prev = merged.get(id);
      if (prev) {
        prev.quantity += it.quantity;
      } else {
        merged.set(id, {
          id,
          productId: it.productId,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          name: it.name,
          sku: it.sku,
          image: it.image,
          unitPrice: it.price,
          priceText: String(it.price),
        });
      }
    }
    return [...merged.values()];
  }, [order.items]);

  const [lines, setLines] = useState<EditableLine[]>(initialLines);
  const [customerId, setCustomerId] = useState<string>(order.customerId || WALK_IN_ID);
  const [discountText, setDiscountText] = useState<string>(order.discount > 0 ? String(order.discount) : "");
  const [gstRate, setGstRate] = useState<number>(order.pos?.gstRate ?? 0);
  const [method, setMethod] = useState<PaymentMethod>(
    METHODS.some((m) => m.method === order.paymentMethod) ? order.paymentMethod : "Cash",
  );
  const [tenderedText, setTenderedText] = useState<string>(
    order.paymentMethod === "Cash" && order.pos?.tendered !== undefined ? String(order.pos.tendered) : "",
  );
  const [reference, setReference] = useState<string>(order.pos?.reference ?? "");
  const [note, setNote] = useState<string>(order.notes ?? "");
  const [picker, setPicker] = useState<{ product: Product; size?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const alreadyCollected = useMemo(
    () => round2((order.pos?.collections ?? []).reduce((a, c) => a + c.amount, 0)),
    [order.pos?.collections],
  );

  const customer = customers.find((c) => c.id === customerId);
  const cartLines: CartLine[] = lines;

  // Live bill math (matches POS computeTotals with bill-level GST).
  const subtotal = round2(lines.reduce((a, l) => a + round2(l.unitPrice * l.quantity), 0));
  const rawDiscount = discountText.trim() ? Number(discountText) : 0;
  const discount = round2(Math.min(Math.max(0, Number.isFinite(rawDiscount) ? rawDiscount : 0), subtotal));
  const taxable = round2(subtotal - discount);
  const tax = round2((taxable * Math.max(0, gstRate)) / 100);
  const exactBill = round2(taxable + tax);
  const total = Math.round(exactBill);
  const roundOff = round2(total - exactBill);

  const remainingDue = Math.max(0, round2(total - alreadyCollected));
  const cash = tenderedText.trim() ? Number(tenderedText) : remainingDue;
  const cashValid = method !== "Cash" || (Number.isFinite(cash) && cash >= 0);
  const change = method === "Cash" && Number.isFinite(cash) ? Math.max(0, round2(cash - remainingDue)) : 0;
  const balance = method === "Cash" && cashValid ? Math.max(0, round2(remainingDue - cash)) : 0;
  const needsCustomer = balance > 0 && !customer;

  const originalQtyByLine = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of order.items) {
      const k = lineKey(it.productId, it.size, it.color);
      m.set(k, (m.get(k) ?? 0) + it.quantity);
    }
    return m;
  }, [order.items]);

  const maxForLine = (l: EditableLine) => {
    const p = productMap.get(l.productId);
    if (!p) return originalQtyByLine.get(l.id) ?? l.quantity;
    return availableFor(p, l.size, l.color, cartLines, l.id);
  };

  const stockIssue = lines.some((l) => l.quantity > maxForLine(l));
  const priceIssue = lines.some((l) => !Number.isFinite(l.unitPrice) || l.unitPrice < 0);
  const canSave = lines.length > 0 && !stockIssue && !priceIssue && cashValid && !needsCustomer && !saving;

  const addLine = (product: Product, size: string, color: string, quantity = 1) => {
    const id = lineKey(product.id, size, color);
    const price = unitPrice(product);
    setLines((cur) => {
      const existing = cur.find((l) => l.id === id);
      if (existing) {
        return cur.map((l) => (l.id === id ? { ...l, quantity: l.quantity + quantity } : l));
      }
      return [
        ...cur,
        {
          id,
          productId: product.id,
          size,
          color,
          quantity,
          name: product.name,
          sku: product.sku,
          image: product.thumbnail,
          unitPrice: price,
          priceText: String(price),
        },
      ];
    });
  };

  const tryAddProduct = (product: Product, size?: string): boolean => {
    if (product.sizes.length === 0 && product.colors.length === 0) {
      if (availableFor(product, "", "", cartLines) <= 0) {
        toast.warning("Out of stock", `${product.name} has no more stock.`);
        return false;
      }
      addLine(product, "", "");
      return true;
    }
    if (product.sizes.length === 0) {
      const sellableColors = product.colors.filter((c) => availableFor(product, "", c.name, cartLines) > 0);
      if (!sellableColors.length) {
        toast.warning("Out of stock", `${product.name} has no more stock.`);
        return false;
      }
      if (sellableColors.length === 1) {
        addLine(product, "", sellableColors[0].name);
        return true;
      }
      setPicker({ product });
      return true;
    }
    const candidateSizes = size ? [size] : product.sizes;
    const options: { size: string; color: string }[] = [];
    for (const s of candidateSizes) {
      const sc = colorsForSize(product, s);
      if (sc.length > 0) {
        for (const c of sc) {
          if (availableFor(product, s, c.name, cartLines) > 0) options.push({ size: s, color: c.name });
        }
      } else if (availableFor(product, s, "", cartLines) > 0) {
        options.push({ size: s, color: "" });
      }
    }
    if (!options.length) {
      toast.warning("Out of stock", size ? `${product.name}: size ${size} is sold out.` : `${product.name} has no more stock.`);
      return false;
    }
    if (options.length === 1) {
      addLine(product, options[0].size, options[0].color);
      return true;
    }
    setPicker({ product, size });
    return true;
  };

  const handleCode = (code: string) => {
    const match = matchScanCode(code, products);
    if (!match) return false;
    return tryAddProduct(match.product, match.size);
  };

  const setQty = (id: string, q: number) => {
    if (q <= 0) setLines((cur) => cur.filter((l) => l.id !== id));
    else setLines((cur) => cur.map((l) => (l.id === id ? { ...l, quantity: q } : l)));
  };

  const setPrice = (id: string, raw: string) => {
    const cleaned = cleanDecimal(raw);
    const num = cleaned === "" ? 0 : Number(cleaned);
    setLines((cur) => cur.map((l) => (l.id === id ? { ...l, priceText: cleaned, unitPrice: Number.isFinite(num) ? num : 0 } : l)));
  };

  const cfg = METHODS.find((m) => m.method === method) ?? METHODS[0];

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const res = await updatePosSale(order.id, {
      lines: lines.map((l) => ({
        productId: l.productId,
        size: l.size,
        color: l.color,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
      })),
      customer: customer
        ? { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone }
        : customerId === order.customerId && order.customerId !== WALK_IN_ID
          ? { id: order.customerId, name: order.customerName, email: order.customerEmail, phone: order.customerPhone }
          : { id: WALK_IN_ID, name: "Walk-in customer", email: "", phone: "" },
      subtotal,
      discount,
      couponCode: discount > 0 ? order.couponCode : undefined,
      tax,
      total,
      roundOff,
      gstRate,
      paymentMethod: method,
      tendered: method === "Cash" ? cash : undefined,
      reference: method !== "Cash" ? reference.trim() || undefined : undefined,
      note: note.trim() || undefined,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error("Could not update POS order", res.error);
      return;
    }
    toast.success("POS order updated", `${res.order.number} saved (${fmt(res.order.total)}).`, { position: "top" });
    onClose();
  };

  return (
    <div className="space-y-5">
      {/* Add item search */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Items</p>
        <ProductSearch
          products={products}
          brandName={brandName}
          categoryName={categoryName}
          onPick={(p) => tryAddProduct(p)}
          onCode={handleCode}
        />

        {lines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-danger/50 bg-danger/5 p-4 text-center text-xs text-danger">
            At least one item is required. Search above to add a product.
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-bg/30">
            {lines.map((l) => {
              const p = productMap.get(l.productId);
              const max = maxForLine(l);
              const colorObj = p?.colors.find((c) => c.name === l.color);
              const variant = formatVariant(l.size, l.color);
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-3 p-3">
                  <Img src={p?.thumbnail ?? l.image} alt={l.name} className="h-11 w-11 shrink-0 rounded-lg border border-line" />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate text-sm font-medium text-fg">{l.name}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-subtle">
                      <span className="font-mono">{l.sku}</span>
                      {variant && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            {colorObj && <ColorDot hex={colorObj.hex} className="h-2.5 w-2.5 border-line" />}
                            {variant}
                          </span>
                        </>
                      )}
                    </p>
                    {l.quantity > max && <p className="mt-0.5 text-[11px] text-danger">Only {max} available in stock</p>}
                  </div>

                  {/* Unit price */}
                  <div className="w-24">
                    <Input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      prefix="₹"
                      aria-label={`Price for ${l.name}`}
                      value={l.priceText}
                      onChange={(e) => setPrice(l.id, e.target.value)}
                      className="h-8 text-right text-xs tabular-nums"
                    />
                  </div>

                  {/* Quantity */}
                  <div className="flex items-center rounded-lg border border-line bg-card">
                    <button
                      type="button"
                      onClick={() => setQty(l.id, l.quantity - 1)}
                      className="flex h-8 w-7 items-center justify-center text-muted hover:text-fg"
                      aria-label={`Decrease quantity for ${l.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-semibold tabular-nums text-fg">{l.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQty(l.id, l.quantity + 1)}
                      disabled={l.quantity >= max}
                      className="flex h-8 w-7 items-center justify-center text-muted hover:text-fg disabled:opacity-35"
                      aria-label={`Increase quantity for ${l.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="w-20 text-right text-sm font-semibold tabular-nums text-fg">{fmt(round2(l.unitPrice * l.quantity))}</span>

                  <button
                    type="button"
                    onClick={() => setLines((cur) => cur.filter((x) => x.id !== l.id))}
                    className="rounded-md p-1.5 text-subtle hover:bg-danger/10 hover:text-danger"
                    aria-label={`Remove ${l.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Customer + Discount / GST */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <Field label="Customer">
            <CustomerPicker value={customerId} onChange={setCustomerId} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Discount (₹)" htmlFor="edit-pos-discount">
              <Input
                id="edit-pos-discount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                prefix="₹"
                placeholder="0"
                value={discountText}
                onChange={(e) => setDiscountText(cleanDecimal(e.target.value))}
              />
            </Field>
            <Field label="GST %" htmlFor="edit-pos-gst">
              <Select
                id="edit-pos-gst"
                value={String(gstRate)}
                onChange={(e) => setGstRate(Number(e.target.value))}
                options={GST_RATES.map((r) => ({ value: String(r), label: `${r}%` }))}
              />
            </Field>
          </div>

          <Field label="Note (optional)" htmlFor="edit-pos-note">
            <Input id="edit-pos-note" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="e.g. Exchanged size" />
          </Field>
        </div>

        {/* Payment & Summary */}
        <div className="space-y-4 rounded-xl border border-line bg-bg/40 p-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Payment method</p>
            <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-4 gap-2">
              {METHODS.map(({ method: m, label, icon: Icon }) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={method === m}
                  onClick={() => {
                    setMethod(m);
                    if (m !== "Cash") setTenderedText("");
                  }}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-medium transition-colors",
                    method === m ? "border-accent bg-accent/10 text-fg" : "border-line bg-card text-muted hover:border-accent/40 hover:text-fg",
                  )}
                >
                  <Icon className={cn("h-4 w-4", method === m && "text-accent")} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {method === "Cash" ? (
            <div className="space-y-2">
              <Field label="Cash received" htmlFor="edit-pos-tendered" hint="Leave empty for exact payable amount">
                <Input
                  id="edit-pos-tendered"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  prefix="₹"
                  placeholder={String(remainingDue)}
                  value={tenderedText}
                  onChange={(e) => setTenderedText(cleanDecimal(e.target.value))}
                  error={!cashValid || needsCustomer}
                />
              </Field>
              {balance > 0 ? (
                <div className={cn("rounded-lg px-3 py-2 text-xs", needsCustomer ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning")}>
                  <div className="flex justify-between font-semibold">
                    <span>Balance pending</span>
                    <span className="tabular-nums">{fmt(balance)}</span>
                  </div>
                  {needsCustomer && <p className="mt-0.5 text-[11px]">Select a saved customer to keep a pending balance.</p>}
                </div>
              ) : change > 0 ? (
                <div className="flex justify-between rounded-lg bg-success/10 px-3 py-2 text-xs font-semibold text-success">
                  <span>Change to return</span>
                  <span className="tabular-nums">{fmt(change)}</span>
                </div>
              ) : null}
            </div>
          ) : (
            <Field label={`${cfg.refLabel ?? "Reference"} (optional)`} htmlFor="edit-pos-ref">
              <Input id="edit-pos-ref" value={reference} onChange={(e) => setReference(e.target.value.slice(0, 60))} placeholder="Transaction / approval ref" />
            </Field>
          )}

          <dl className="space-y-1.5 border-t border-line pt-3 text-sm">
            <div className="flex justify-between text-muted">
              <dt>Subtotal ({lines.reduce((a, l) => a + l.quantity, 0)} items)</dt>
              <dd className="tabular-nums text-fg">{fmt(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-muted">
                <dt>Discount</dt>
                <dd className="tabular-nums text-success">−{fmt(discount)}</dd>
              </div>
            )}
            {tax > 0 && (
              <div className="flex justify-between text-muted">
                <dt>GST ({gstRate}%)</dt>
                <dd className="tabular-nums text-fg">{fmt(tax)}</dd>
              </div>
            )}
            {roundOff !== 0 && (
              <div className="flex justify-between text-muted">
                <dt>Round off</dt>
                <dd className="tabular-nums text-fg">
                  {roundOff > 0 ? "+" : "−"}
                  {fmt(Math.abs(roundOff), { decimals: 2 })}
                </dd>
              </div>
            )}
            {alreadyCollected > 0 && (
              <div className="flex justify-between text-xs text-muted">
                <dt>Paid in later collections</dt>
                <dd className="tabular-nums text-success">{fmt(alreadyCollected)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-dashed border-line pt-2 text-base font-semibold text-fg">
              <dt>Total</dt>
              <dd className="tabular-nums">{fmt(total)}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSave} loading={saving} disabled={!canSave} icon={<Save className="h-4 w-4" />}>
          Save changes
        </Button>
      </div>

      <VariantPicker
        product={picker?.product ?? null}
        presetSize={picker?.size}
        lines={cartLines}
        onClose={() => setPicker(null)}
        onAdd={(size, color, quantity) => {
          if (!picker) return;
          addLine(picker.product, size, color, quantity);
          setPicker(null);
        }}
      />
    </div>
  );
}
