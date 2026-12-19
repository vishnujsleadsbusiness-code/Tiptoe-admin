"use client";

import { Minus, Plus, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { Button, ColorDot, Img, Modal } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import type { Product } from "@/types";
import { cn } from "@/utils/cn";
import { colorsForSize, isTotalOnlyStock } from "@/utils/variants";
import { availableFor, type CartLine, unitPrice } from "./posUtils";

interface VariantPickerProps {
  product: Product | null;
  presetSize?: string;
  lines: CartLine[];
  onAdd: (size: string, color: string, quantity: number) => void;
  onClose: () => void;
}

/** Size / colour / quantity chooser shown when a product has more than one sellable option. */
export function VariantPicker({ product, presetSize, lines, onAdd, onClose }: VariantPickerProps) {
  const title = !product
    ? "Choose variant"
    : product.sizes.length > 0 && product.colors.length > 0
      ? "Choose size & colour"
      : product.sizes.length > 0
        ? "Choose size"
        : "Choose colour";
  return (
    <Modal open={!!product} onClose={onClose} size="md" title={title} description={product ? `${product.name} · ${product.sku}` : undefined}>
      {product && <PickerBody key={`${product.id}-${presetSize ?? ""}`} product={product} presetSize={presetSize} lines={lines} onAdd={onAdd} />}
    </Modal>
  );
}

function PickerBody({ product, presetSize, lines, onAdd }: { product: Product; presetSize?: string; lines: CartLine[]; onAdd: VariantPickerProps["onAdd"] }) {
  const fmt = useCurrency();
  const hasSizes = product.sizes.length > 0;
  const totalOnly = isTotalOnlyStock(product);

  const sizeLeft = (s: string) => {
    if (totalOnly) return availableFor(product, s, "", lines);
    const sc = colorsForSize(product, s);
    if (sc.length === 0) return availableFor(product, s, "", lines);
    if (product.variantStock) return sc.reduce((a, c) => a + availableFor(product, s, c.name, lines), 0);
    return Math.min(product.sizeStock[s] ?? 0, Math.max(...sc.map((c) => availableFor(product, s, c.name, lines)), 0));
  };
  const sellableSizes = product.sizes.filter((s) => sizeLeft(s) > 0);
  const [size, setSize] = useState<string>(
    !hasSizes ? "" : presetSize && sizeLeft(presetSize) > 0 ? presetSize : sellableSizes.length === 1 ? sellableSizes[0] : "",
  );

  const colorLeft = (c: string) => (hasSizes ? (size ? availableFor(product, size, c, lines) : Math.max(0, product.colorStock[c] ?? 0)) : availableFor(product, "", c, lines));
  const sizeColorOptions = hasSizes ? (size ? colorsForSize(product, size) : []) : product.colors;
  const sellableColors = sizeColorOptions.filter((c) => colorLeft(c.name) > 0);
  const needsColor = hasSizes ? (size ? sizeColorOptions.length > 0 : product.colors.length > 0) : product.colors.length > 0;

  const [color, setColor] = useState<string>(sellableColors.length === 1 ? sellableColors[0].name : "");
  const [qty, setQty] = useState(1);

  const effectiveColor = !needsColor ? "" : color && colorLeft(color) > 0 ? color : sellableColors.length === 1 ? sellableColors[0].name : "";
  const ready = (!hasSizes || !!size) && (!needsColor || !!effectiveColor);
  const max = ready ? availableFor(product, size, effectiveColor, lines) : 0;
  const canAdd = ready && max > 0 && qty <= max;

  const submit = () => {
    if (canAdd) onAdd(size, effectiveColor, qty);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-5"
    >
      <div className="flex items-center gap-4">
        <Img src={product.thumbnail} alt={product.name} className="h-20 w-20 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-fg">{product.name}</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-fg">
            {fmt(unitPrice(product))}
            {product.discountPrice != null && <span className="ml-2 text-sm font-normal text-subtle line-through">{fmt(product.price)}</span>}
          </p>
          <p className="text-xs text-subtle">{product.stock} pairs in stock</p>
        </div>
      </div>

      {hasSizes && (
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Size</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {product.sizes.map((s) => {
              const left = sizeLeft(s);
              const selected = size === s;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={left === 0}
                  onClick={() => {
                    setSize(s);
                    setColor("");
                    setQty(1);
                  }}
                  aria-pressed={selected}
                  className={cn(
                    "flex h-12 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35",
                    selected ? "border-accent bg-accent text-accent-fg" : "border-line bg-bg/40 text-fg hover:border-accent/50",
                  )}
                >
                  {s}
                  <span className={cn("text-[10px] font-normal", selected ? "text-accent-fg/70" : "text-subtle")}>{left === 0 ? "sold out" : `${left} left`}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {product.colors.length > 0 && (!hasSizes || !size || sizeColorOptions.length > 0) && (
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Colour</legend>
          {hasSizes && !size && <p className="text-sm text-subtle">Pick a size first to see its colours.</p>}
          <div className="flex flex-wrap gap-2">
            {sellableColors.map((c) => {
              const left = colorLeft(c.name);
              const selected = effectiveColor === c.name;
              return (
                <button
                  key={c.name}
                  type="button"
                  disabled={left === 0}
                  onClick={() => {
                    setColor(c.name);
                    setQty(1);
                  }}
                  aria-pressed={selected}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-35",
                    selected ? "border-accent bg-accent/10 text-fg" : "border-line bg-bg/40 text-muted hover:border-accent/50 hover:text-fg",
                  )}
                >
                  <ColorDot hex={c.hex} className="border-line" />
                  {c.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Qty</span>
          <div className="flex items-center rounded-xl border border-line">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex h-10 w-10 items-center justify-center text-muted hover:text-fg" aria-label="Decrease quantity">
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums text-fg">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(Math.max(1, max), q + 1))}
              disabled={!canAdd || qty >= max}
              className="flex h-10 w-10 items-center justify-center text-muted hover:text-fg disabled:opacity-40"
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {ready ? (
            <span className="text-xs text-subtle">{max} available</span>
          ) : (
            <span className="text-xs text-warning">{hasSizes && !size ? "Pick a size" : "Pick a colour"}</span>
          )}
        </div>
        <Button type="submit" size="lg" disabled={!canAdd} icon={<ShoppingCart className="h-4 w-4" />}>
          Add {canAdd ? fmt(unitPrice(product) * qty) : "to cart"}
        </Button>
      </div>
    </form>
  );
}
