"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, ScanBarcode, X } from "lucide-react";
import { useMemo, useRef, useState, type RefObject } from "react";
import { Img } from "@/components/ui";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useCurrency } from "@/hooks/useCurrency";
import type { Product } from "@/types";
import { cn } from "@/utils/cn";
import { isSellable, unitPrice } from "./posUtils";

interface ProductSearchProps {
  products: Product[];
  brandName: Record<string, string>;
  categoryName: Record<string, string>;
  onPick: (product: Product) => void;
  /** Called on Enter. Return true when the text was a barcode/SKU that got added. */
  onCode: (code: string) => boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}

const MAX_RESULTS = 8;

/** Search-as-you-type product picker for the till, with full keyboard support. */
export function ProductSearch({ products, brandName, categoryName, onPick, onCode, inputRef }: ProductSearchProps) {
  const fmt = useCurrency();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  /** Phase 1: with the product grid hidden, clicking the empty box (or pressing ↓) lists popular products. */
  const [browse, setBrowse] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const localRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? localRef;
  useClickOutside(
    wrapRef,
    () => {
      setOpen(false);
      setBrowse(false);
    },
    open,
  );

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) {
      if (!browse) return [];
      return products
        .filter(isSellable)
        .sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name))
        .slice(0, MAX_RESULTS);
    }
    const scored: { p: Product; score: number }[] = [];
    for (const p of products) {
      const sku = p.sku.toLowerCase();
      const name = p.name.toLowerCase();
      const hay = `${name} ${sku} ${brandName[p.brandId] ?? ""} ${categoryName[p.categoryId] ?? ""} ${p.shoeType}`.toLowerCase();
      if (!term.split(/\s+/).every((t) => hay.includes(t))) continue;
      let score = 0;
      if (sku === term) score += 100;
      else if (sku.startsWith(term)) score += 40;
      if (name.startsWith(term)) score += 30;
      if (isSellable(p)) score += 10;
      scored.push({ p, score });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name))
      .slice(0, MAX_RESULTS)
      .map((s) => s.p);
  }, [q, browse, products, brandName, categoryName]);

  const pick = (p: Product) => {
    if (!isSellable(p)) return;
    onPick(p);
    setQ("");
    setOpen(false);
    setBrowse(false);
    ref.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open || (!q.trim() && !browse)) {
        setBrowse(true);
        setOpen(true);
        setActive(0);
        return;
      }
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const text = q.trim();
      if (!text) {
        // Browsing popular products: Enter picks the highlighted one.
        if (showList && results[active]) pick(results[active]);
        return;
      }
      // A scanned/typed barcode wins over the highlighted result.
      if (onCode(text)) {
        setQ("");
        setOpen(false);
        return;
      }
      const r = results[active];
      if (r) pick(r);
    } else if (e.key === "Escape") {
      if (q) setQ("");
      else {
        setOpen(false);
        setBrowse(false);
      }
    }
  };

  const showList = open && (q.trim().length > 0 || browse); // phase 1: was q.trim().length > 0

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <ScanBarcode className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-accent" />
        <input
          ref={ref}
          data-scan-input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => {
            setBrowse(true);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder="Scan barcode or search name, SKU, brand…"
          aria-label="Scan or search products"
          role="combobox"
          aria-expanded={showList}
          aria-controls="pos-search-list"
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          className="h-12 w-full rounded-xl border border-line bg-card pl-11 pr-24 text-[15px] text-fg placeholder:text-subtle transition-colors focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {q ? (
            <button
              type="button"
              onClick={() => {
                setQ("");
                ref.current?.focus();
              }}
              className="rounded-lg p-1.5 text-subtle hover:bg-card-2 hover:text-fg"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="hidden rounded-md border border-line bg-card-2 px-1.5 py-0.5 text-[10px] font-medium text-subtle sm:block">F2</kbd>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showList && (
          <motion.ul
            id="pos-search-list"
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute inset-x-0 z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-card p-1.5 shadow-2xl shadow-black/40"
          >
            {!q.trim() && results.length > 0 && (
              <li role="presentation" className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">
                Popular products · type to search
              </li>
            )}
            {results.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted">
                {q.trim() ? `No products match “${q.trim()}”.` : "No products in stock."}
                {q.trim() && <span className="mt-1 block text-xs text-subtle">Press Enter to try it as a barcode.</span>}
              </li>
            ) : (
              results.map((p, i) => {
                const sellable = isSellable(p);
                return (
                  <li key={p.id} role="option" aria-selected={active === i} aria-disabled={!sellable}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(p)}
                      disabled={!sellable}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        active === i ? "bg-card-2" : "hover:bg-card-2/60",
                      )}
                    >
                      <Img src={p.thumbnail} alt="" className="h-11 w-11 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-fg">{p.name}</span>
                        <span className="block truncate font-mono text-[11px] text-subtle">
                          {p.sku} · {brandName[p.brandId] ?? "—"}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold tabular-nums text-fg">{fmt(unitPrice(p))}</span>
                        <span className={cn("block text-[11px]", p.stock === 0 ? "text-danger" : p.stock <= p.lowStockThreshold ? "text-warning" : "text-subtle")}>
                          {!p.active || p.status === "draft" ? "Unavailable" : p.stock === 0 ? "Out of stock" : `${p.stock} in stock`}
                        </span>
                      </span>
                      {active === i && sellable && <CornerDownLeft className="hidden h-3.5 w-3.5 shrink-0 text-subtle sm:block" />}
                    </button>
                  </li>
                );
              })
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
