"use client";

import { Boxes } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ColorDot, EmptyState, Img, Skeleton, StatusBadge } from "@/components/ui";
import type { Product } from "@/types";
import { cn } from "@/utils/cn";
import { sortSizes, stockStatus, variantTone, type AdjustTarget } from "./stock";

interface MatrixProps {
  products: Product[];
  loading?: boolean;
  onAdjust: (t: AdjustTarget) => void;
}

function ProductCell({ p }: { p: Product }) {
  return (
    <div className="flex min-w-52 items-center gap-3">
      <Img src={p.thumbnail} alt={p.name} className="h-9 w-9 shrink-0 rounded-lg border border-line" />
      <div className="min-w-0">
        <Link href={`/products/${p.id}`} className="block truncate text-sm font-medium text-fg hover:text-accent">
          {p.name}
        </Link>
        <p className="truncate font-mono text-[11px] text-subtle">{p.sku}</p>
      </div>
    </div>
  );
}

function Shell({ loading, empty, children }: { loading?: boolean; empty: boolean; children: React.ReactNode }) {
  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-line bg-card p-5">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (empty) {
    return (
      <div className="rounded-2xl border border-line bg-card">
        <EmptyState icon={<Boxes />} title="No products match" description="Try adjusting your search or filters." />
      </div>
    );
  }
  return <div className="overflow-hidden rounded-2xl border border-line bg-card">{children}</div>;
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-line px-4 py-3 text-[11px] text-subtle">
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded border border-danger/30 bg-danger/15" /> Out of stock
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded border border-warning/30 bg-warning/15" /> 1–2 units
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded border border-line bg-bg/60" /> Healthy
      </span>
      <span className="ml-auto">Click any cell to adjust that variant</span>
    </div>
  );
}

export function SizeMatrix({ products, loading, onAdjust }: MatrixProps) {
  const sizes = useMemo(() => sortSizes(Array.from(new Set(products.flatMap((p) => p.sizes)))), [products]);

  return (
    <Shell loading={loading} empty={products.length === 0}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-bg/40">
              <th className="sticky left-0 z-10 bg-card px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-subtle">Product</th>
              {sizes.map((s) => (
                <th key={s} className="px-1.5 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-subtle">
                  {s}
                </th>
              ))}
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-subtle">Total</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-line/60 last:border-0 hover:bg-card-2/40">
                <td className="sticky left-0 z-10 bg-card px-4 py-2.5">
                  <ProductCell p={p} />
                </td>
                {sizes.map((s) => {
                  const carries = p.sizes.includes(s);
                  const qty = p.sizeStock[s] ?? 0;
                  return (
                    <td key={s} className="px-1.5 py-2.5 text-center">
                      {carries ? (
                        <button
                          type="button"
                          onClick={() => onAdjust({ productId: p.id, variantKind: "size", variantKey: s })}
                          title={`Size ${s}: ${qty} units — click to adjust`}
                          className={cn(
                            "h-8 w-10 cursor-pointer rounded-lg border text-xs font-semibold tabular-nums transition-all hover:scale-105 hover:border-accent/60",
                            variantTone(qty),
                          )}
                        >
                          {qty}
                        </button>
                      ) : (
                        <span className="text-xs text-line">—</span>
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-2.5 text-right">
                  <div className="flex flex-col items-end gap-1">
                    <span className="font-semibold tabular-nums text-fg">{p.stock}</span>
                    <StatusBadge status={stockStatus(p)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legend />
    </Shell>
  );
}

export function ColorMatrix({ products, loading, onAdjust }: MatrixProps) {
  return (
    <Shell loading={loading} empty={products.length === 0}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-bg/40">
              <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-subtle">Product</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-subtle">Colour stock</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-subtle">Colour total</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-subtle">Total stock</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const colorTotal = p.colors.reduce((a, c) => a + (p.colorStock[c.name] ?? 0), 0);
              const mismatch = p.colors.length > 0 && colorTotal !== p.stock;
              return (
                <tr key={p.id} className="border-b border-line/60 last:border-0 hover:bg-card-2/40">
                  <td className="px-4 py-3">
                    <ProductCell p={p} />
                  </td>
                  <td className="px-4 py-3">
                    {p.colors.length === 0 ? (
                      <span className="text-xs text-subtle">No colours set</span>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {p.colors.map((c) => {
                          const qty = p.colorStock[c.name] ?? 0;
                          return (
                            <button
                              key={c.name}
                              type="button"
                              onClick={() => onAdjust({ productId: p.id, variantKind: "color", variantKey: c.name })}
                              title={`${c.name}: ${qty} units — click to adjust`}
                              className={cn(
                                "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors hover:border-accent/60",
                                variantTone(qty),
                              )}
                            >
                              <ColorDot hex={c.hex} />
                              <span className="text-muted">{c.name}</span>
                              <span className="font-semibold tabular-nums">{qty}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-fg">{p.colors.length ? colorTotal : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={cn("tabular-nums", mismatch ? "text-warning" : "text-muted")} title={mismatch ? "Colour total differs from total stock" : undefined}>
                      {p.stock}
                      {mismatch && " ⚠"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="border-t border-line px-4 py-3 text-[11px] text-subtle">
        Colour stock is tracked independently. ⚠ marks products whose colour total differs from the size-wise total.
      </div>
    </Shell>
  );
}
