"use client";

import {
  Camera,
  CircleCheckBig,
  ExternalLink,
  // History, // phase 1: Held sales removed
  PauseCircle,
  Play,
  Printer,
  // ReceiptText, // phase 1: sale-complete dialog removed
  ScanBarcode,
  // ShoppingCart, // phase 1: mobile cart bar removed
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button,
  ButtonLink,
  EmptyState,
  Img,
  Modal,
  PageHeader,
} from "@/components/ui";
import { scanBeep, useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { useCurrency } from "@/hooks/useCurrency";
import { matchScanCode } from "@/lib/barcode";
import { completePosSale } from "@/store/actions";
import {
  useBrandStore,
  useCategoryStore,
  useCouponStore,
  useCustomerStore,
  useOrderStore,
  useProductStore,
} from "@/store/entities";
import { useSettingsStore } from "@/store/settings";
import { toast } from "@/store/ui";
import type { Order, Product } from "@/types";
import { cn } from "@/utils/cn";
import { timeAgo } from "@/utils/format";
import { colorsForSize, formatVariant } from "@/utils/variants";
import { CameraScanner } from "./CameraScanner";
// import { CartPanel } from "./CartPanel"; // phase 1: replaced by SaleItems + PaymentSummary on one page
// import { CheckoutModal } from "./CheckoutModal"; // phase 1: Pay completes the sale without a dialog
import type { PaymentDetails } from "./CheckoutModal";
import { ProductSearch } from "./ProductSearch";
import { usePosStore } from "./posStore";
import {
  availableFor,
  computeTotals,
  isSellable,
  unitPrice,
  WALK_IN_ID,
} from "./posUtils";
import { /* Receipt, */ ReceiptPrintPortal } from "./Receipt";
import { PaymentSummary, SaleItems } from "./SalePanels";
import { WhatsAppReceiptButton } from "./WhatsAppReceipt";
import { VariantPicker } from "./VariantPicker";

/**
 * Laptop and desktop (lg+): the POS works like a till app. The workspace is sized to end at the
 * bottom of the window, so the page itself never scrolls: the product grid scrolls inside its
 * panel and the cart (with the Charge button) always fills the full height. Phones keep normal scrolling.
 */
function useFitToViewport(
  ref: RefObject<HTMLDivElement | null>,
  bottomGap = 24,
  minHeight = 420,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (window.innerWidth < 1024) {
          el.style.height = "";
          return;
        }
        const top = el.getBoundingClientRect().top + window.scrollY;
        el.style.height = `${Math.max(minHeight, window.innerHeight - top - bottomGap)}px`;
      });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
    };
  }, [ref, bottomGap, minHeight]);
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function PosView() {
  const fmt = useCurrency();
  const products = useProductStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const brands = useBrandStore((s) => s.items);
  const coupons = useCouponStore((s) => s.items);
  const customers = useCustomerStore((s) => s.items);
  const orders = useOrderStore((s) => s.items);
  const taxSettings = useSettingsStore((s) => s.settings.tax);

  const lines = usePosStore((s) => s.lines);
  const discount = usePosStore((s) => s.discount);
  const gstRate = usePosStore((s) => s.gstRate);
  const customerId = usePosStore((s) => s.customerId);
  // const held = usePosStore((s) => s.held); // phase 1: Hold / Held removed
  const addItem = usePosStore((s) => s.addItem);

  const [picker, setPicker] = useState<{
    product: Product;
    size?: string;
  } | null>(null);
  const [camera, setCamera] = useState(false);
  // Phase 1: no payment dialog, no receipt dialog, no mobile cart sheet and no category grid.
  // const [checkout, setCheckout] = useState(false);
  // const [receipt, setReceipt] = useState<Order | null>(null);
  // const [cartOpen, setCartOpen] = useState(false);
  // const [category, setCategory] = useState("all");
  // const [heldOpen, setHeldOpen] = useState(false); // phase 1: Hold / Held removed
  /** The sale just paid: shown as a banner with Print receipt, and used by the print portal. */
  const [lastSale, setLastSale] = useState<Order | null>(null);
  /** Bumped after each sale so the payment form starts fresh (Cash, exact amount). */
  const [saleKey, setSaleKey] = useState(0);
  const payRef = useRef<HTMLButtonElement>(null);
  const [flash, setFlash] = useState<{
    ok: boolean;
    text: string;
    id: number;
  } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const workRef = useRef<HTMLDivElement>(null);
  useFitToViewport(workRef);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const brandName = useMemo(
    () => Object.fromEntries(brands.map((b) => [b.id, b.name])),
    [brands],
  );
  const categoryName = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const totals = useMemo(
    () => computeTotals(lines, productMap, discount, coupons, taxSettings, gstRate), // GST % from the payment summary dropdown
    [lines, productMap, discount, coupons, taxSettings, gstRate],
  );
  const customer = customers.find((c) => c.id === customerId);
  /* Phase 1: only used by the product grid, which is hidden.
  const inCart = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines)
      m.set(l.productId, (m.get(l.productId) ?? 0) + l.quantity);
    return m;
  }, [lines]);
  */

  const today = useMemo(() => {
    const from = startOfToday();
    const list = orders.filter(
      (o) =>
        o.channel === "pos" &&
        o.createdAt >= from &&
        o.status !== "Cancelled" &&
        o.status !== "Returned",
    );
    return {
      count: list.length,
      revenue: list.reduce((a, o) => a + o.total, 0),
    };
  }, [orders]);

  const say = useCallback(
    (ok: boolean, text: string) => setFlash({ ok, text, id: Date.now() }),
    [],
  );

  /** Adds a product: straight into the cart when only one option (or no variants) is left, else opens the picker. */
  const tryAdd = useCallback(
    (product: Product, size?: string): boolean => {
      if (!isSellable(product)) {
        scanBeep("error");
        say(
          false,
          `${product.name} is ${product.stock === 0 ? "out of stock" : "not available for sale"}`,
        );
        return false;
      }
      const current = usePosStore.getState().lines;
      // No sizes and no colours: add directly using total stock.
      if (product.sizes.length === 0 && product.colors.length === 0) {
        if (availableFor(product, "", "", current) <= 0) {
          scanBeep("error");
          say(false, `${product.name}: no more stock`);
          return false;
        }
        scanBeep("ok");
        addItem(product.id, "", "");
        say(true, `Added ${product.name}`);
        return true;
      }
      // Colours only (no sizes).
      if (product.sizes.length === 0) {
        const sellableColors = product.colors.filter((c) => availableFor(product, "", c.name, current) > 0);
        if (!sellableColors.length) {
          scanBeep("error");
          say(false, `${product.name}: no more stock`);
          return false;
        }
        scanBeep("ok");
        if (sellableColors.length === 1) {
          addItem(product.id, "", sellableColors[0].name);
          say(true, `Added ${product.name} · ${sellableColors[0].name}`);
          return true;
        }
        setPicker({ product });
        return true;
      }
      // Sizes (with optional colours per size).
      const candidateSizes = size ? [size] : product.sizes;
      const options: { size: string; color: string }[] = [];
      for (const s of candidateSizes) {
        const sc = colorsForSize(product, s);
        if (sc.length > 0) {
          for (const c of sc) {
            if (availableFor(product, s, c.name, current) > 0) options.push({ size: s, color: c.name });
          }
        } else if (availableFor(product, s, "", current) > 0) {
          options.push({ size: s, color: "" });
        }
      }
      if (!options.length) {
        scanBeep("error");
        say(
          false,
          size
            ? `${product.name}: size ${size} is sold out`
            : `${product.name}: no more stock`,
        );
        return false;
      }
      scanBeep("ok");
      if (options.length === 1) {
        const only = options[0];
        addItem(product.id, only.size, only.color);
        const variant = formatVariant(only.size, only.color);
        say(true, `Added ${product.name}${variant ? ` · ${variant}` : ""}`);
        return true;
      }
      setPicker({ product, size });
      return true;
    },
    [addItem, say],
  );

  const handleCode = useCallback(
    (code: string) => {
      const match = matchScanCode(code, products);
      if (!match) {
        scanBeep("error");
        say(false, `No product matches “${code.trim()}”`);
        return false;
      }
      return tryAdd(match.product, match.size);
    },
    [products, tryAdd, say],
  );

  const anyModal = !!picker || camera; // phase 1: was also checkout || !!receipt || heldOpen
  useBarcodeScanner(handleCode, { enabled: !anyModal });

  // F2 focuses the search box, F9 pays (phase 1: was "opens payment").
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyModal) return;
      if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "F9" && usePosStore.getState().lines.length) {
        e.preventDefault();
        // setCheckout(true); // phase 1: no payment dialog
        payRef.current?.click(); // a disabled Pay button ignores this
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyModal]);

  const complete = async (p: PaymentDetails) => {
    const res = await completePosSale({
      lines: totals.rows.map((r) => ({
        productId: r.product.id,
        size: r.line.size,
        color: r.line.color,
        quantity: r.line.quantity,
        unitPrice: r.unit,
      })),
      customer: customer
        ? {
            id: customer.id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
          }
        : { id: WALK_IN_ID, name: "Walk-in customer", email: "", phone: "" },
      subtotal: totals.subtotal,
      discount: totals.discount,
      couponCode: totals.coupon?.code,
      tax: totals.tax,
      total: totals.total,
      roundOff: totals.roundOff,
      gstRate,
      paymentMethod: p.method,
      tendered: p.tendered,
      reference: p.reference,
      note: p.note,
    });
    if (!res.ok) {
      scanBeep("error");
      toast.error("Sale not completed", res.error);
      return;
    }
    usePosStore.getState().clear();
    // Phase 1: no payment or receipt dialog. The sale is done; a banner offers Print receipt.
    // setCheckout(false);
    // setCartOpen(false);
    // setReceipt(res.order);
    setLastSale(res.order);
    setSaleKey((k) => k + 1);
    // Phase 1: the paid banner above the sale list replaces this toast (it covered the Pay button).
    // toast.success(
    //   `Sale ${res.order.number} completed`,
    //   `${fmt(res.order.total)} paid by ${res.order.paymentMethod}`,
    // );
    setFlash(null);
    setTimeout(() => searchRef.current?.focus(), 50);
  };

  /* Phase 1: Hold / Held removed.
  const holdSale = () => {
    const label = customer ? customer.name : undefined;
    usePosStore.getState().hold(label);
    // setCartOpen(false); // phase 1: no mobile cart sheet
    toast.info("Sale on hold", "Resume it from Held sales.");
  };
  */

  /* Phase 1: the category chips and product grid are hidden; products are added from the search dropdown or by scanning.
  const visible = useMemo(() => {
    const list =
      category === "all"
        ? products
        : products.filter((p) => p.categoryId === category);
    return [...list]
      .filter((p) => p.active && p.status !== "draft")
      .sort(
        (a, b) => Number(b.stock > 0) - Number(a.stock > 0) || b.sold - a.sold,
      );
  }, [products, category]);
  const usedCategories = useMemo(
    () =>
      categories.filter((c) =>
        products.some(
          (p) => p.categoryId === c.id && p.active && p.status !== "draft",
        ),
      ),
    [categories, products],
  );
  */

  return (
    <div /* phase 1: was className="pb-24 lg:pb-0" (room for the mobile cart bar) */>
      <PageHeader
        className="lg:mb-4"
        title="Point of Sale"
        description="Scan or search products, take payment and print a receipt."
        actions={
          <>
            <div className="mr-1 hidden text-right sm:block">
              <p className="text-[11px] uppercase tracking-wider text-subtle">
                Store sales today
              </p>
              <p className="text-sm font-semibold tabular-nums text-fg">
                {fmt(today.revenue)}{" "}
                <span className="font-normal text-muted">
                  · {today.count} {today.count === 1 ? "bill" : "bills"}
                </span>
              </p>
            </div>
            {/* Phase 1: Held sales removed.
            <Button
              variant="secondary"
              onClick={() => setHeldOpen(true)}
              icon={<History className="h-4 w-4" />}
            >
              Held{held.length ? ` (${held.length})` : ""}
            </Button>
            */}
            <Button
              variant="secondary"
              onClick={() => setCamera(true)}
              icon={<Camera className="h-4 w-4" />}
            >
              Scan with camera
            </Button>
          </>
        }
      />

      <div
        ref={workRef}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_400px]"
      >
        {/* Search / scan, then the products added to this sale */}
        <div className="flex min-w-0 flex-col gap-3 lg:min-h-0">
          <ProductSearch
            products={products}
            brandName={brandName}
            categoryName={categoryName}
            onPick={(p) => tryAdd(p)}
            onCode={handleCode}
            inputRef={searchRef}
          />

          <div
            aria-live="polite"
            className="flex min-h-5 items-center gap-2 text-xs"
          >
            {flash ? (
              <span
                key={flash.id}
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  flash.ok ? "text-success" : "text-danger",
                )}
              >
                <ScanBarcode className="h-3.5 w-3.5" /> {flash.text}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-subtle">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                </span>
                Barcode scanner ready. Scan any time, no need to click the
                search box.
              </span>
            )}
          </div>

          {lastSale && (
            <div
              role="status"
              /* Phones: icon, text and dismiss on the first row, the buttons full width below.
                 Wider: everything on one row (buttons wrap under the text if the column is narrow). */
              className="flex flex-wrap items-start gap-x-3 gap-y-3 rounded-2xl border border-success/30 bg-success/10 px-4 py-3 sm:items-center sm:gap-x-4"
            >
              <CircleCheckBig className="mt-0.5 h-5 w-5 shrink-0 text-success sm:mt-0" />
              <div className="min-w-0 flex-1 basis-48 break-words">
                <p className="text-sm font-semibold text-fg">
                  Sale {lastSale.number}{" "}
                  {lastSale.pos?.balance ? "saved" : "paid"} ·{" "}
                  {fmt(lastSale.total)} by {lastSale.paymentMethod}
                </p>
                <p className="text-xs text-muted">
                  {lastSale.pos?.change
                    ? `Give change ${fmt(lastSale.pos.change)}. `
                    : ""}
                  {lastSale.customerName}
                  {lastSale.pos?.balance ? (
                    <span className="font-semibold text-warning">
                      {" "}
                      · {fmt(lastSale.pos.paid ?? 0)} paid,{" "}
                      {fmt(lastSale.pos.balance)} pending
                    </span>
                  ) : null}
                </p>
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Dismiss"
                onClick={() => setLastSale(null)}
                className="-mr-1 -mt-1 shrink-0 sm:order-last sm:m-0"
              >
                <X className="h-4 w-4" />
              </Button>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5" /* phones: Print + WhatsApp, View full width below */>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Printer className="h-3.5 w-3.5" />}
                  onClick={() => window.print()}
                >
                  Print receipt
                </Button>
                <WhatsAppReceiptButton order={lastSale} />
                <ButtonLink
                  size="sm"
                  variant="secondary"
                  href={`/orders/${lastSale.id}`}
                  icon={<ExternalLink className="h-3.5 w-3.5" />}
                  className="col-span-2 sm:col-span-1 sm:border-transparent sm:bg-transparent"
                >
                  View
                </ButtonLink>
              </div>
            </div>
          )}

          <SaleItems
            totals={totals}
            // onHold={holdSale} // phase 1: Hold removed
            className="min-h-[14rem] lg:flex-1"
          />

          {/* Phase 1: category chips and the product grid are hidden (search dropdown and scanning only).
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Categories"
          >
            {[{ id: "all", name: "All" }, ...usedCategories].map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={category === c.id}
                onClick={() => setCategory(c.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors sm:text-sm",
                  category === c.id
                    ? "border-accent bg-accent text-accent-fg"
                    : "border-line bg-card text-muted hover:text-fg",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No products in this category"
              description="Pick another category or add products to the catalogue."
            />
          ) : (
            <div className="lg:-mr-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-2 lg:[scrollbar-width:thin]">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
                {visible.map((p) => {
                  const sellable = isSellable(p);
                  const qty = inCart.get(p.id) ?? 0;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => tryAdd(p)}
                        disabled={!sellable}
                        className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-card text-left transition-all hover:-translate-y-0.5 hover:border-accent/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-card-2">
                          <Img
                            src={p.thumbnail}
                            alt={p.name}
                            className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                          />
                          {qty > 0 && (
                            <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-fg shadow">
                              {qty}
                            </span>
                          )}
                          {!sellable && (
                            <span className="absolute inset-x-0 bottom-0 bg-black/70 py-1 text-center text-[11px] font-semibold uppercase tracking-wider text-white">
                              {p.stock === 0 ? "Out of stock" : "Unavailable"}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-1 flex-col p-3">
                          <p className="line-clamp-2 text-sm font-medium leading-snug text-fg">
                            {p.name}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[10px] text-subtle">
                            {p.sku}
                          </p>
                          <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                            <span className="text-sm font-semibold tabular-nums text-fg">
                              {fmt(unitPrice(p))}
                            </span>
                            <span
                              className={cn(
                                "text-[11px]",
                                p.stock <= p.lowStockThreshold
                                  ? "text-warning"
                                  : "text-subtle",
                              )}
                            >
                              {p.stock} left
                            </span>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          */}
        </div>

        {/* Payment summary: beside the list on laptop and desktop, below it on phones */}
        <PaymentSummary
          key={saleKey}
          totals={totals}
          onPay={complete}
          payButtonRef={payRef}
          className="lg:h-full"
        />

        {/* Phase 1: the cart column is replaced by SaleItems + PaymentSummary.
        <div className="hidden min-h-0 lg:block">
          <CartPanel
            totals={totals}
            onCharge={() => setCheckout(true)}
            // onHold={holdSale} // phase 1: Hold removed
            className="h-full"
          />
        </div>
        */}
      </div>

      {/* Phase 1: the mobile cart bar, cart sheet and payment dialog are hidden; everything is on the page.
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/90 p-3 backdrop-blur-xl lg:hidden no-print">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-card px-3 py-2 text-left"
          >
            <span className="relative">
              <ShoppingCart className="h-5 w-5 text-accent" />
              {totals.units > 0 && (
                <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-fg">
                  {totals.units}
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] text-subtle">View cart</span>
              <span className="block truncate text-sm font-semibold tabular-nums text-fg">
                {fmt(totals.total)}
              </span>
            </span>
          </button>
          <Button
            size="lg"
            onClick={() => setCheckout(true)}
            disabled={!totals.rows.length}
          >
            Charge
          </Button>
        </div>
      </div>

      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        size="lg"
        title="Current sale"
      >
        <CartPanel
          totals={totals}
          onCharge={() => {
            setCartOpen(false);
            setCheckout(true);
          }}
          onHold={holdSale}
          className="border-0 bg-transparent"
        />
      </Modal>
      */}

      <VariantPicker
        product={picker?.product ?? null}
        presetSize={picker?.size}
        lines={lines}
        onClose={() => setPicker(null)}
        onAdd={(size, color, quantity) => {
          if (!picker) return;
          addItem(picker.product.id, size, color, quantity);
          const variant = formatVariant(size, color);
          say(
            true,
            `Added ${quantity} × ${picker.product.name}${variant ? ` · ${variant}` : ""}`,
          );
          setPicker(null);
          searchRef.current?.focus();
        }}
      />

      <CameraScanner
        open={camera}
        onClose={() => setCamera(false)}
        onDetected={handleCode}
      />

      {/* Phase 1: Pay completes the sale straight away, so there is no payment dialog.
      <CheckoutModal
        open={checkout}
        totals={totals}
        customerName={customer?.name ?? "Walk-in customer"}
        onClose={() => setCheckout(false)}
        onComplete={complete}
      />
      */}

      {/* Phase 1: Held sales removed.
      <HeldSalesModal
        open={heldOpen}
        onClose={() => setHeldOpen(false)}
        productMap={productMap}
        customers={customers}
      />
      */}

      {/* Phase 1: no "Sale complete" dialog; the banner above the sale list offers Print receipt.
      <Modal
        open={!!receipt}
        onClose={() => setReceipt(null)}
        size="md"
        title="Sale complete"
        description={
          receipt
            ? `${receipt.number} · ${fmt(receipt.total)} paid by ${receipt.paymentMethod}`
            : undefined
        }
        footer={
          receipt && (
            <>
              <ButtonLink
                href={`/orders/${receipt.id}`}
                variant="ghost"
                icon={<ExternalLink className="h-4 w-4" />}
              >
                View order
              </ButtonLink>
              <Button
                variant="secondary"
                icon={<Printer className="h-4 w-4" />}
                onClick={() => window.print()}
              >
                Print receipt
              </Button>
              <Button
                onClick={() => {
                  setReceipt(null);
                  setTimeout(() => searchRef.current?.focus(), 50);
                }}
                icon={<ReceiptText className="h-4 w-4" />}
              >
                New sale
              </Button>
            </>
          )
        }
      >
        {receipt && (
          <div className="space-y-3">
            {receipt.pos?.change ? (
              <div className="flex items-center justify-between rounded-xl bg-success/10 px-4 py-3">
                <span className="text-sm font-medium text-success">
                  Give change
                </span>
                <span className="text-2xl font-semibold tabular-nums text-success">
                  {fmt(receipt.pos.change)}
                </span>
              </div>
            ) : null}
            <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-line bg-white">
              <Receipt order={receipt} />
            </div>
          </div>
        )}
      </Modal>
      */}
      <ReceiptPrintPortal order={lastSale} />
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- phase 1: Held sales removed from the POS; kept for restoring.
function HeldSalesModal({
  open,
  onClose,
  productMap,
  customers,
}: {
  open: boolean;
  onClose: () => void;
  productMap: Map<string, Product>;
  customers: { id: string; name: string }[];
}) {
  const fmt = useCurrency();
  const held = usePosStore((s) => s.held);
  const resume = usePosStore((s) => s.resume);
  const dropHeld = usePosStore((s) => s.dropHeld);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Held sales"
      description="Parked carts. Resuming one parks the current cart, so nothing is lost."
    >
      {held.length === 0 ? (
        <EmptyState
          icon={<PauseCircle />}
          title="No held sales"
          description="Use Hold on the cart to park a sale while you serve someone else."
        />
      ) : (
        <ul className="divide-y divide-line/60 rounded-xl border border-line">
          {held.map((h) => {
            const units = h.lines.reduce((a, l) => a + l.quantity, 0);
            const value = h.lines.reduce((a, l) => {
              const p = productMap.get(l.productId);
              return a + (p ? unitPrice(p) * l.quantity : 0);
            }, 0);
            const first = productMap.get(h.lines[0]?.productId ?? "");
            const who =
              customers.find((c) => c.id === h.customerId)?.name ??
              "Walk-in customer";
            return (
              <li key={h.id} className="flex items-center gap-3 p-3">
                {first ? (
                  <Img
                    src={first.thumbnail}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-lg"
                  />
                ) : (
                  <span className="h-11 w-11 rounded-lg bg-card-2" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">
                    {h.label}
                  </p>
                  <p className="truncate text-xs text-subtle">
                    {units} items · {fmt(value)} · {who} ·{" "}
                    {timeAgo(h.createdAt)}
                  </p>
                </div>
                <Button
                  size="sm"
                  icon={<Play className="h-3.5 w-3.5" />}
                  onClick={() => {
                    resume(h.id);
                    onClose();
                    toast.success("Sale resumed", h.label);
                  }}
                >
                  Resume
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Delete ${h.label}`}
                  onClick={() => dropHeld(h.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-subtle">
        Held sales don’t reserve stock. Completed sales appear in{" "}
        <Link href="/pos-orders" className="text-accent hover:underline">
          POS Orders
        </Link>
        .
      </p>
    </Modal>
  );
}
