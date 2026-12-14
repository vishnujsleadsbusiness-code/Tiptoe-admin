"use client";

import { useMemo } from "react";
import { useOrderStore } from "@/store/entities";

export interface CustomerStats {
  orders: number;
  spent: number;
  lastOrder: string | null;
}

const EMPTY: CustomerStats = { orders: 0, spent: 0, lastOrder: null };

/** Per-customer order totals derived from the orders store (cancelled orders excluded from spend). */
export function useCustomerStats() {
  const orders = useOrderStore((s) => s.items);
  return useMemo(() => {
    const map = new Map<string, CustomerStats>();
    for (const o of orders) {
      const cur = map.get(o.customerId) ?? { ...EMPTY };
      cur.orders += 1;
      if (o.status !== "Cancelled") cur.spent += o.total;
      if (!cur.lastOrder || o.createdAt > cur.lastOrder) cur.lastOrder = o.createdAt;
      map.set(o.customerId, cur);
    }
    return { get: (id: string) => map.get(id) ?? EMPTY };
  }, [orders]);
}
