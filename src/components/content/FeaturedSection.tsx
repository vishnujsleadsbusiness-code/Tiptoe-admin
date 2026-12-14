"use client";

import { ArrowDown, ArrowUp, Check, RotateCcw, Save, Search, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, EmptyState, Img, Input } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { logActivity } from "@/store/actions";
import { useProductStore } from "@/store/entities";
import { useContentStore } from "@/store/settings";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
import { SectionCard } from "../settings/shared";

const MAX = 8;

export function FeaturedSection() {
  const fmt = useCurrency();
  const saved = useContentStore((s) => s.content.featuredProductIds);
  const updateSection = useContentStore((s) => s.updateSection);
  const products = useProductStore((s) => s.items);
  const [selected, setSelected] = useState<string[]>(() => saved.slice(0, MAX));
  const [q, setQ] = useState("");

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const selectedProducts = selected.map((id) => productMap.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => !term || `${p.name} ${p.sku}`.toLowerCase().includes(term));
  }, [products, q]);

  const dirty = selected.join("|") !== saved.join("|");

  const toggle = (id: string) => {
    if (selected.includes(id)) setSelected(selected.filter((x) => x !== id));
    else if (selected.length >= MAX) toast.warning(`You can feature up to ${MAX} products`);
    else setSelected([...selected, id]);
  };
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...selected];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    setSelected(next);
  };
  const save = () => {
    updateSection("featuredProductIds", selected);
    logActivity("content", `Featured products updated (${selected.length} items)`);
    toast.success("Featured products saved", `${selected.length} products will appear on the homepage.`);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <SectionCard
        title="Featured lineup"
        description={`Shown in this order on the homepage · ${selected.length}/${MAX} selected`}
        icon={<Sparkles />}
        action={
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setSelected(saved.slice(0, MAX))} icon={<RotateCcw className="h-3.5 w-3.5" />}>
              Reset
            </Button>
            <Button size="sm" disabled={!dirty} onClick={save} icon={<Save className="h-3.5 w-3.5" />}>
              Save
            </Button>
          </div>
        }
      >
        {selectedProducts.length === 0 ? (
          <EmptyState icon={<Sparkles />} title="No featured products" description="Pick products from the catalog on the right." className="py-10" />
        ) : (
          <ol className="space-y-2">
            {selectedProducts.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 rounded-xl border border-line bg-bg/40 p-2.5">
                <span className="w-5 text-center text-xs font-semibold text-subtle">{i + 1}</span>
                <Img src={p.thumbnail} alt={p.name} className="h-11 w-11 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{p.name}</p>
                  <p className="text-xs text-subtle">
                    {p.sku} · {fmt(p.discountPrice ?? p.price)}
                  </p>
                </div>
                <div className="flex gap-0.5">
                  <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" disabled={i === selectedProducts.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="hover:text-danger" onClick={() => toggle(p.id)} aria-label="Remove">
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
        {dirty && <p className="mt-4 text-xs text-warning">Unsaved changes</p>}
      </SectionCard>

      <SectionCard title="Catalog" description="Click a product to add or remove it.">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" leftIcon={<Search />} aria-label="Search products" />
        <div className="mt-4 grid max-h-[520px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {results.map((p) => {
            const on = selected.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggle(p.id)}
                aria-pressed={on}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-2 text-left transition-colors",
                  on ? "border-accent/50 bg-accent/5" : "border-line bg-bg/30 hover:border-line hover:bg-card-2",
                )}
              >
                <Img src={p.thumbnail} alt={p.name} className="h-10 w-10 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-fg">{p.name}</span>
                  <span className="flex items-center gap-1.5 text-[11px] text-subtle">
                    {fmt(p.discountPrice ?? p.price)}
                    {p.status === "draft" && <Badge className="px-1.5 py-0 text-[9px]">Draft</Badge>}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                    on ? "border-accent bg-accent text-accent-fg" : "border-line",
                  )}
                >
                  {on && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
          {results.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted">No products match “{q}”.</p>}
        </div>
      </SectionCard>
    </div>
  );
}
