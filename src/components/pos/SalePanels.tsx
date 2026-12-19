"use client";

import { Minus, /* PauseCircle, */ Plus, ScanBarcode, ShoppingCart, Trash2, X } from "lucide-react"; // phase 1: Hold removed
import { type RefObject, useState } from "react";
import { Button, ColorDot, Img, Input, Select } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import type { PaymentMethod } from "@/types";
import { cn } from "@/utils/cn";
import { DiscountControl, Row } from "./CartPanel";
import { METHODS, type PaymentDetails } from "./CheckoutModal";
import { CustomerPicker } from "./CustomerPicker";
import { usePosStore } from "./posStore";
import { useCustomerStore } from "@/store/entities";
import { availableFor, type PosTotals, quickCashAmounts } from "./posUtils";

/** GST rates offered on the POS; the chosen % applies to the bill after discount. */
export const GST_RATES = [0, 5, 12, 18, 28];

/** True when any line asks for more pairs than are in stock. */
export function hasStockIssue(totals: PosTotals, lines: ReturnType<typeof usePosStore.getState>["lines"]) {
  return totals.rows.some((r) => r.line.quantity > availableFor(r.product, r.line.size, r.line.color, lines, r.line.id));
}

/* -------------------------------------------------------------------------- */
/*  Products in the sale: sits under the search / scan bar                    */
/* -------------------------------------------------------------------------- */

// phase 1: Hold removed, so onHold is optional and unused.
export function SaleItems({ totals, className }: { totals: PosTotals; onHold?: () => void; className?: string }) {
  const fmt = useCurrency();
  const lines = usePosStore((s) => s.lines);
  const removeLine = usePosStore((s) => s.removeLine);
  const clear = usePosStore((s) => s.clear);
  const [confirmClear, setConfirmClear] = useState(false);
  const empty = totals.rows.length === 0;

  return (
    <section aria-label="Products in this sale" className={cn("flex min-h-0 flex-col rounded-2xl border border-line bg-card", className)}>
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <ShoppingCart className="h-4.5 w-4.5 shrink-0 text-accent" />
          <h2 className="truncate text-sm font-semibold text-fg">Products in this sale</h2>
          {!empty && <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">{totals.units}</span>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {/* Phase 1: Hold removed.
          <Button variant="ghost" size="sm" onClick={onHold} disabled={empty} icon={<PauseCircle className="h-3.5 w-3.5" />}>
            Hold
          </Button>
          */}
          {confirmClear ? (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                clear();
                setConfirmClear(false);
              }}
              onBlur={() => setConfirmClear(false)}
              autoFocus
            >
              Clear all?
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)} disabled={empty} icon={<Trash2 className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          )}
        </div>
      </header>

      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card-2 text-muted">
            <ScanBarcode className="h-6 w-6" />
          </span>
          <p className="text-sm font-medium text-fg">No products yet</p>
          <p className="max-w-xs text-xs text-subtle">Scan a barcode, or search above, pick the size and colour and press Add. The product shows up here.</p>
        </div>
      ) : (
        <>
          <div className="hidden grid-cols-[minmax(0,1fr)_88px_104px_96px_28px] gap-3 border-b border-line px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-subtle sm:grid">
            <span>Product</span>
            <span className="text-right">Price</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Amount</span>
            <span />
          </div>
          <ul className="min-h-0 flex-1 divide-y divide-line/60 overflow-y-auto">
            {totals.rows.map(({ line, product, unit, amount }) => {
              const max = availableFor(product, line.size, line.color, lines, line.id);
              const color = product.colors.find((c) => c.name === line.color);
              return (
                <li key={line.id} className="px-4 py-3">
                  <div className="flex items-center gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_88px_104px_96px_28px]">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Img src={product.thumbnail} alt={product.name} className="h-12 w-12 shrink-0 rounded-lg" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">{product.name}</p>
                        <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-subtle">
                          <span className="font-mono">{product.sku}</span>
                          {line.size && (
                            <>
                              <span>·</span>
                              <span>Size {line.size}</span>
                            </>
                          )}
                          {line.color && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                {color && <ColorDot hex={color.hex} className="h-2.5 w-2.5 border-line" />}
                                {line.color}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className="hidden text-right text-sm tabular-nums text-muted sm:block">{fmt(unit)}</span>
                    <span className="hidden justify-center sm:flex">
                      <Qty lineId={line.id} quantity={line.quantity} max={max} />
                    </span>
                    <span className="hidden text-right text-sm font-semibold tabular-nums text-fg sm:block">{fmt(amount)}</span>
                    <button type="button" onClick={() => removeLine(line.id)} className="shrink-0 self-start rounded p-1 text-subtle hover:text-danger sm:self-center" aria-label={`Remove ${product.name}`}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {/* Phones: quantity and amount on their own row */}
                  <div className="mt-2 flex items-center justify-between gap-2 pl-15 sm:hidden">
                    <Qty lineId={line.id} quantity={line.quantity} max={max} />
                    <span className="text-right">
                      <span className="block text-sm font-semibold tabular-nums text-fg">{fmt(amount)}</span>
                      {line.quantity > 1 && <span className="block text-[10px] tabular-nums text-subtle">{fmt(unit)} each</span>}
                    </span>
                  </div>
                  {line.quantity > max && <p className="mt-1 pl-15 text-[11px] text-danger">Only {max} in stock. Reduce the quantity.</p>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function Qty({ lineId, quantity, max }: { lineId: string; quantity: number; max: number }) {
  const setQuantity = usePosStore((s) => s.setQuantity);
  return (
    <div className="flex items-center rounded-lg border border-line">
      <button type="button" onClick={() => setQuantity(lineId, quantity - 1)} className="flex h-8 w-8 items-center justify-center text-muted hover:text-fg" aria-label="Decrease quantity">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums text-fg">{quantity}</span>
      <button
        type="button"
        onClick={() => setQuantity(lineId, quantity + 1)}
        disabled={quantity >= max}
        className="flex h-8 w-8 items-center justify-center text-muted hover:text-fg disabled:opacity-35"
        aria-label="Increase quantity"
        title={quantity >= max ? "No more stock for this size and colour" : undefined}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Payment summary: customer, discount, bill, payment method and Pay         */
/* -------------------------------------------------------------------------- */

interface PaymentSummaryProps {
  totals: PosTotals;
  /** Pay completes the sale straight away; there is no confirmation step. */
  onPay: (p: PaymentDetails) => void | Promise<void>;
  /** The Pay button, so F9 can press it. */
  payButtonRef?: RefObject<HTMLButtonElement | null>;
  className?: string;
}

export function PaymentSummary({ totals, onPay, payButtonRef, className }: PaymentSummaryProps) {
  const fmt = useCurrency();
  const lines = usePosStore((s) => s.lines);
  const customerId = usePosStore((s) => s.customerId);
  const setCustomer = usePosStore((s) => s.setCustomer);
  const gstRate = usePosStore((s) => s.gstRate);
  const setGstRate = usePosStore((s) => s.setGstRate);
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  /** Empty means the exact amount. */
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  /** The sale is being saved on the server: Pay is locked so it cannot be charged twice. */
  const [busy, setBusy] = useState(false);

  const empty = totals.rows.length === 0;
  const cfg = METHODS.find((m) => m.method === method)!;
  const customer = useCustomerStore((s) => s.items.find((c) => c.id === customerId));
  const cash = tendered.trim() ? Number(tendered) : totals.total;
  // Cash below the payable amount is allowed: the rest is kept as the customer's pending balance.
  const cashValid = method !== "Cash" || (Number.isFinite(cash) && cash >= 0); // was: cash >= totals.total
  const change = method === "Cash" && Number.isFinite(cash) ? Math.max(0, cash - totals.total) : 0;
  const balance = method === "Cash" && cashValid && !empty ? Math.max(0, Math.round((totals.total - cash) * 100) / 100) : 0;
  const needsCustomer = balance > 0 && !customer;
  const stockIssue = hasStockIssue(totals, lines);
  const canPay = !empty && !stockIssue && cashValid && !needsCustomer;

  // Not a <form>: the discount control inside has its own form, and forms cannot be nested.
  const pay = async () => {
    if (!canPay || busy) return;
    setBusy(true);
    try {
      await onPay({ method, tendered: method === "Cash" ? cash : undefined, reference: reference.trim() || undefined, note: note.trim() || undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Payment summary" className={cn("flex min-h-0 flex-col rounded-2xl border border-line bg-card", className)}>
      <header className="border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold text-fg">Payment summary</h2>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 [scrollbar-width:thin]">
        <CustomerPicker value={customerId} onChange={setCustomer} />

        <div>
          <DiscountControl key={empty ? "empty" : "active"} totals={totals} disabled={empty} defaultOpen />
          <div className="mt-3 flex items-center justify-between gap-3">
            <label htmlFor="pos-gst" className="text-xs font-semibold uppercase tracking-wider text-muted">
              GST
            </label>
            <Select
              id="pos-gst"
              aria-label="GST rate"
              value={String(gstRate)}
              onChange={(e) => setGstRate(Number(e.target.value))}
              options={GST_RATES.map((r) => ({ value: String(r), label: `${r}%` }))}
              className="h-8 w-28 text-sm"
            />
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row label={`Subtotal (${totals.units} ${totals.units === 1 ? "item" : "items"})`} value={fmt(totals.subtotal)} />
            {totals.discount > 0 && <Row label={totals.discountLabel} value={`−${fmt(totals.discount)}`} valueClass="text-success" />}
            {totals.tax > 0 && <Row label={totals.taxInclusive ? `${totals.taxLabel} (included)` : totals.taxLabel} value={fmt(totals.tax)} />}
            {totals.roundOff !== 0 && <Row label="Round off" value={`${totals.roundOff > 0 ? "+" : "−"}${fmt(Math.abs(totals.roundOff), { decimals: 2 })}`} />}
          </dl>
        </div>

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
                  setReference("");
                }}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-medium transition-colors",
                  method === m ? "border-accent bg-accent/10 text-fg" : "border-line bg-bg/40 text-muted hover:border-accent/40 hover:text-fg",
                )}
              >
                <Icon className={cn("h-4.5 w-4.5", method === m && "text-accent")} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {method === "Cash" ? (
          <div className="space-y-2">
            <label htmlFor="pos-tendered" className="block text-xs font-medium text-muted">
              Cash received
            </label>
            <Input
              id="pos-tendered"
              inputMode="decimal"
              prefix="₹"
              value={tendered}
              placeholder={String(totals.total)}
              onChange={(e) => setTendered(e.target.value.replace(/[^\d.]/g, ""))}
              onFocus={(e) => e.currentTarget.select()}
              error={!cashValid || needsCustomer}
              className="h-10 font-semibold tabular-nums"
            />
            {!cashValid && <p className="text-[11px] text-danger">Enter a valid amount</p>}
            {/* was: "At least {fmt(totals.total)}" — part payment is now allowed */}
            {!empty && (
              <div className="grid grid-cols-4 gap-1.5">
                {quickCashAmounts(totals.total).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTendered(v === totals.total ? "" : String(v))}
                    className={cn("h-8 rounded-lg border text-xs font-medium tabular-nums transition-colors", cash === v ? "border-accent bg-accent/10 text-fg" : "border-line text-muted hover:text-fg")}
                  >
                    {v === totals.total ? "Exact" : fmt(v)}
                  </button>
                ))}
              </div>
            )}
            {balance > 0 ? (
              <div className={cn("rounded-xl px-3 py-2", needsCustomer ? "bg-danger/10" : "bg-warning/10")}>
                <div className="flex items-center justify-between">
                  <span className={cn("text-xs font-medium", needsCustomer ? "text-danger" : "text-warning")}>Balance pending</span>
                  <span className={cn("text-base font-semibold tabular-nums", needsCustomer ? "text-danger" : "text-warning")}>{fmt(balance)}</span>
                </div>
                <p className={cn("mt-0.5 text-[11px]", needsCustomer ? "text-danger" : "text-muted")}>
                  {needsCustomer ? "Select a customer above to keep a pending balance." : `Added to ${customer!.name}'s pending amount.`}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-success/10 px-3 py-2">
                <span className="text-xs font-medium text-success">Change to return</span>
                <span className="text-base font-semibold tabular-nums text-success">{fmt(change)}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="pos-ref" className="block text-xs font-medium text-muted">
              {cfg.refLabel ?? "Reference"} <span className="font-normal text-subtle">(optional)</span>
            </label>
            <Input id="pos-ref" value={reference} onChange={(e) => setReference(e.target.value.slice(0, 40))} placeholder="e.g. 4521 8890 1123" className="h-10" />
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="pos-note" className="block text-xs font-medium text-muted">
            Note <span className="font-normal text-subtle">(optional)</span>
          </label>
          <Input id="pos-note" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="e.g. Gift wrap" className="h-10" />
        </div>
      </div>

      <div className="border-t border-line p-4">
        <div className="flex items-end justify-between">
          <span className="text-sm font-medium text-muted">Payable amount</span>
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-fg">{fmt(totals.total)}</span>
        </div>
        <Button ref={payButtonRef} size="lg" className="mt-3 w-full text-base" onClick={pay} loading={busy} disabled={!canPay || busy}>
          {balance > 0 ? `Pay ${fmt(cash)} · ${fmt(balance)} pending` : `Pay ${fmt(totals.total)}`}
          <kbd className="ml-1 hidden rounded bg-accent-fg/10 px-1.5 py-0.5 text-[10px] font-medium sm:inline">F9</kbd>
        </Button>
      </div>
    </section>
  );
}
