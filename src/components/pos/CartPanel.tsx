"use client";

import { BadgePercent, Minus, PauseCircle, Plus, ScanBarcode, ShoppingCart, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button, ColorDot, Img, Input } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { cn } from "@/utils/cn";
import { CustomerPicker } from "./CustomerPicker";
import { usePosStore } from "./posStore";
import { availableFor, type CartDiscount, type PosTotals } from "./posUtils";

interface CartPanelProps {
  totals: PosTotals;
  onCharge: () => void;
  onHold: () => void;
  className?: string;
}

/** The current sale: customer, line items, discount and the bill. */
export function CartPanel({ totals, onCharge, onHold, className }: CartPanelProps) {
  const fmt = useCurrency();
  const lines = usePosStore((s) => s.lines);
  const customerId = usePosStore((s) => s.customerId);
  const setCustomer = usePosStore((s) => s.setCustomer);
  const setQuantity = usePosStore((s) => s.setQuantity);
  const removeLine = usePosStore((s) => s.removeLine);
  const clear = usePosStore((s) => s.clear);
  const [confirmClear, setConfirmClear] = useState(false);

  const empty = totals.rows.length === 0;

  return (
    <section aria-label="Current sale" className={cn("flex min-h-0 flex-col rounded-2xl border border-line bg-card", className)}>
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-4.5 w-4.5 text-accent" />
          <h2 className="text-sm font-semibold text-fg">Current sale</h2>
          {!empty && <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">{totals.units}</span>}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onHold} disabled={empty} icon={<PauseCircle className="h-3.5 w-3.5" />}>
            Hold
          </Button>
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

      <div className="border-b border-line p-3">
        <CustomerPicker value={customerId} onChange={setCustomer} />
      </div>

      <div className="min-h-[8rem] flex-1 overflow-y-auto">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card-2 text-muted">
              <ScanBarcode className="h-6 w-6" />
            </span>
            <p className="text-sm font-medium text-fg">Scan a barcode to start</p>
            <p className="text-xs text-subtle">Or search and tap a product.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line/60">
            {totals.rows.map(({ line, product, unit, amount }) => {
              const max = availableFor(product, line.size, line.color, lines, line.id);
              const color = product.colors.find((c) => c.name === line.color);
              return (
                <li key={line.id} className="flex gap-3 px-4 py-3">
                  <Img src={product.thumbnail} alt={product.name} className="h-14 w-14 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-medium text-fg">{product.name}</p>
                      <button type="button" onClick={() => removeLine(line.id)} className="-mr-1 rounded p-1 text-subtle hover:text-danger" aria-label={`Remove ${product.name}`}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {(line.size || line.color) && (
                      <p className="flex items-center gap-1.5 text-[11px] text-subtle">
                        {line.size && <span>Size {line.size}</span>}
                        {line.size && line.color && <span>·</span>}
                        {line.color && (
                          <>
                            {color && <ColorDot hex={color.hex} className="h-2.5 w-2.5 border-line" />}
                            <span>{line.color}</span>
                          </>
                        )}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-lg border border-line">
                        <button type="button" onClick={() => setQuantity(line.id, line.quantity - 1)} className="flex h-7 w-7 items-center justify-center text-muted hover:text-fg" aria-label="Decrease quantity">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums text-fg">{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQuantity(line.id, line.quantity + 1)}
                          disabled={line.quantity >= max}
                          className="flex h-7 w-7 items-center justify-center text-muted hover:text-fg disabled:opacity-35"
                          aria-label="Increase quantity"
                          title={line.quantity >= max ? "No more stock for this size and colour" : undefined}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums text-fg">{fmt(amount)}</p>
                        {line.quantity > 1 && <p className="text-[10px] tabular-nums text-subtle">{fmt(unit)} each</p>}
                      </div>
                    </div>
                    {line.quantity > max && <p className="mt-1 text-[11px] text-danger">Only {max} in stock. Reduce the quantity.</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-line p-4">
        <DiscountControl key={empty ? "empty" : "active"} totals={totals} disabled={empty} />
        <dl className="mt-3 space-y-1.5 text-sm">
          <Row label={`Subtotal (${totals.units} ${totals.units === 1 ? "item" : "items"})`} value={fmt(totals.subtotal)} />
          {totals.discount > 0 && <Row label={totals.discountLabel} value={`−${fmt(totals.discount)}`} valueClass="text-success" />}
          {totals.tax > 0 && <Row label={totals.taxInclusive ? `${totals.taxLabel} (included)` : totals.taxLabel} value={fmt(totals.tax)} />}
          {totals.roundOff !== 0 && <Row label="Round off" value={`${totals.roundOff > 0 ? "+" : "−"}${fmt(Math.abs(totals.roundOff), { decimals: 2 })}`} />}
        </dl>
        <div className="mt-3 flex items-end justify-between border-t border-dashed border-line pt-3">
          <span className="text-sm font-medium text-muted">Total</span>
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-fg">{fmt(totals.total)}</span>
        </div>
        <Button size="lg" className="mt-3 w-full text-base" onClick={onCharge} disabled={empty || totals.rows.some((r) => r.line.quantity > availableFor(r.product, r.line.size, r.line.color, lines, r.line.id))}>
          Charge {fmt(totals.total)}
          <kbd className="ml-1 hidden rounded bg-accent-fg/10 px-1.5 py-0.5 text-[10px] font-medium sm:inline">F9</kbd>
        </Button>
      </div>
    </section>
  );
}

export function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={cn("tabular-nums text-fg", valueClass)}>{value}</dd>
    </div>
  );
}

const MODES: { kind: CartDiscount["kind"]; label: string }[] = [
  { kind: "none", label: "None" },
  { kind: "percent", label: "%" },
  { kind: "fixed", label: "₹" },
  { kind: "coupon", label: "Coupon" },
];

/** `defaultOpen`: show the % / ₹ inputs straight away (the one-page POS) instead of behind a link. */
export function DiscountControl({ totals, disabled, defaultOpen }: { totals: PosTotals; disabled: boolean; defaultOpen?: boolean }) {
  const discount = usePosStore((s) => s.discount);
  const setDiscount = usePosStore((s) => s.setDiscount);
  const [open, setOpen] = useState(!!defaultOpen || discount.kind !== "none");
  const [draft, setDraft] = useState(() => (discount.kind === "coupon" ? discount.code : discount.kind === "none" ? "" : String(discount.value)));
  const [mode, setMode] = useState<CartDiscount["kind"]>(discount.kind === "none" ? "percent" : discount.kind);

  const apply = (m: CartDiscount["kind"], raw: string) => {
    if (m === "none" || !raw.trim()) return setDiscount({ kind: "none" });
    if (m === "coupon") return setDiscount({ kind: "coupon", code: raw.trim().toUpperCase() });
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return setDiscount({ kind: "none" });
    setDiscount(m === "percent" ? { kind: "percent", value: Math.min(100, n) } : { kind: "fixed", value: n });
  };

  if (!open) {
    return (
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:opacity-40">
        <BadgePercent className="h-3.5 w-3.5" /> Add discount or coupon
      </button>
    );
  }

  return (
    <fieldset disabled={disabled} className="space-y-2 disabled:opacity-50">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">Discount</span>
        <button
          type="button"
          onClick={() => {
            setDiscount({ kind: "none" });
            setDraft("");
            setOpen(!!defaultOpen);
          }}
          className="text-[11px] text-subtle hover:text-fg"
        >
          Remove
        </button>
      </div>
      <div className="flex gap-2">
        <div className="flex shrink-0 rounded-lg border border-line p-0.5" role="radiogroup" aria-label="Discount type">
          {MODES.filter((m) => m.kind !== "none").map((m) => (
            <button
              key={m.kind}
              type="button"
              role="radio"
              aria-checked={mode === m.kind}
              onClick={() => {
                setMode(m.kind);
                setDraft("");
                setDiscount({ kind: "none" });
              }}
              className={cn("rounded-md px-2 py-1 text-xs font-medium", mode === m.kind ? "bg-card-2 text-fg" : "text-muted hover:text-fg")}
            >
              {m.label}
            </button>
          ))}
        </div>
        <form
          className="flex min-w-0 flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            apply(mode, draft);
          }}
        >
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (mode !== "coupon") apply(mode, e.target.value);
            }}
            inputMode={mode === "coupon" ? "text" : "decimal"}
            placeholder={mode === "coupon" ? "Code" : mode === "percent" ? "e.g. 10" : "Amount"}
            aria-label={mode === "coupon" ? "Coupon code" : "Discount value"}
            className="h-8 uppercase"
          />
          {mode === "coupon" && (
            <Button type="submit" size="sm" variant="secondary">
              Apply
            </Button>
          )}
        </form>
      </div>
      {discount.kind === "coupon" && totals.couponError && <p className="text-[11px] text-danger">{totals.couponError}</p>}
      {discount.kind === "coupon" && totals.coupon && <p className="text-[11px] text-success">{totals.coupon.description}</p>}
    </fieldset>
  );
}
