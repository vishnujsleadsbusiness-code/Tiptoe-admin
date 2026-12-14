"use client";

import { ChevronRight, House } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { segmentLabel } from "@/lib/navigation";
import { useCustomerStore, useOrderStore, useProductStore } from "@/store/entities";

export function Breadcrumbs() {
  const pathname = usePathname();
  const products = useProductStore((s) => s.items);
  const orders = useOrderStore((s) => s.items);
  const customers = useCustomerStore((s) => s.items);
  const segments = pathname.split("/").filter(Boolean);
  // An in-store order lives under "POS Orders", even though its detail page is /orders/<id>.
  const posOrder = segments[0] === "orders" && orders.some((o) => o.id === segments[1] && o.channel === "pos");

  const label = (seg: string, parent?: string) => {
    if (parent === "products") return products.find((p) => p.id === seg)?.name ?? segmentLabel(seg);
    if (parent === "orders") return orders.find((o) => o.id === seg)?.number ?? segmentLabel(seg);
    if (parent === "customers") return customers.find((c) => c.id === seg)?.name ?? segmentLabel(seg);
    return segmentLabel(seg);
  };

  return (
    <nav aria-label="Breadcrumb" className="mb-4 no-print">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-subtle">
        <li>
          <Link href="/dashboard" className="flex items-center gap-1 transition-colors hover:text-accent">
            <House className="h-3.5 w-3.5" />
            <span className="sr-only">Home</span>
          </Link>
        </li>
        {segments.map((seg, i) => {
          const href = posOrder && i === 0 ? "/pos-orders" : "/" + segments.slice(0, i + 1).join("/");
          const last = i === segments.length - 1;
          return (
            <li key={href} className="flex items-center gap-1.5">
              <ChevronRight className="h-3 w-3 text-line" />
              {last ? (
                <span className="max-w-48 truncate font-medium text-muted" aria-current="page">
                  {label(seg, segments[i - 1])}
                </span>
              ) : (
                <Link href={href} className="max-w-48 truncate transition-colors hover:text-accent">
                  {posOrder && i === 0 ? segmentLabel("pos-orders") : label(seg, segments[i - 1])}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
