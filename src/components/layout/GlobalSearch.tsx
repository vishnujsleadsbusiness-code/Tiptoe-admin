"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Package, Search, ShoppingBag, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useCurrency } from "@/hooks/useCurrency";
import { NAV_ITEMS } from "@/lib/navigation";
import { useCustomerStore, useOrderStore, useProductStore } from "@/store/entities";
import { cn } from "@/utils/cn";
import { Img } from "../ui/media";

interface Result {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  href: string;
  image?: string;
  icon: typeof Package;
}

export function GlobalSearch() {
  const router = useRouter();
  const fmt = useCurrency();
  const products = useProductStore((s) => s.items);
  const orders = useOrderStore((s) => s.items);
  const customers = useCustomerStore((s) => s.items);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useClickOutside(ref, () => setOpen(false), open);
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase();
    if (!term) {
      return NAV_ITEMS.slice(0, 6).map((n) => ({ id: n.href, group: "Quick links", title: n.label, href: n.href, icon: n.icon }));
    }
    const pages: Result[] = NAV_ITEMS.filter((n) => n.label.toLowerCase().includes(term)).map((n) => ({
      id: n.href,
      group: "Pages",
      title: n.label,
      href: n.href,
      icon: n.icon,
    }));
    const prods: Result[] = products
      .filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(term))
      .slice(0, 5)
      .map((p) => ({ id: p.id, group: "Products", title: p.name, subtitle: `${p.sku} · ${fmt(p.discountPrice ?? p.price)}`, href: `/products/${p.id}`, image: p.thumbnail, icon: Package }));
    const ords: Result[] = orders
      .filter((o) => `${o.number} ${o.customerName}`.toLowerCase().includes(term))
      .slice(0, 5)
      .map((o) => ({ id: o.id, group: "Orders", title: o.number, subtitle: `${o.customerName} · ${fmt(o.total)} · ${o.status}`, href: `/orders/${o.id}`, icon: ShoppingBag }));
    const custs: Result[] = customers
      .filter((c) => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(term))
      .slice(0, 5)
      .map((c) => ({ id: c.id, group: "Customers", title: c.name, subtitle: c.email, href: `/customers/${c.id}`, icon: User }));
    return [...pages, ...prods, ...ords, ...custs];
  }, [q, products, orders, customers, fmt]);

  const go = (r: Result) => {
    setOpen(false);
    setQ("");
    inputRef.current?.blur();
    router.push(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    }
  };

  let lastGroup = "";

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search…"
          aria-label="Global search"
          className="h-10 w-full rounded-xl border border-line bg-bg/60 pl-9 pr-3 text-sm sm:pr-16 text-fg placeholder:text-subtle transition-colors focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-card-2 px-1.5 py-0.5 text-[10px] font-medium text-subtle sm:block">
          Ctrl K
        </kbd>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-x-3 top-[4.25rem] z-50 max-h-[75vh] overflow-y-auto rounded-xl sm:absolute sm:inset-x-0 sm:top-full sm:mt-2 sm:max-h-[70vh] border border-line bg-card p-1.5 shadow-2xl shadow-black/60"
          >
            {results.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted">No results for “{q}”</p>
            ) : (
              results.map((r, i) => {
                const header = r.group !== lastGroup ? r.group : null;
                lastGroup = r.group;
                const Icon = r.icon;
                return (
                  <div key={`${r.group}-${r.id}`}>
                    {header && <p className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-subtle">{header}</p>}
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(r)}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                        active === i ? "bg-card-2" : "hover:bg-card-2/60",
                      )}
                    >
                      {r.image ? (
                        <Img src={r.image} alt="" className="h-8 w-8 rounded-lg" />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-bg text-muted">
                          <Icon className="h-4 w-4" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-fg">{r.title}</span>
                        {r.subtitle && <span className="block truncate text-xs text-subtle">{r.subtitle}</span>}
                      </span>
                      {active === i && <CornerDownLeft className="h-3.5 w-3.5 text-subtle" />}
                    </button>
                  </div>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
