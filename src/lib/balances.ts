import { isRevenueOrder } from "@/lib/analytics";
import type { Order } from "@/types";

/**
 * Pending balances (customer credit).
 *
 * A POS sale can be part-paid: the rest is kept on the order as `pos.balance` and the order's
 * payment status is "Pending". A customer's pending amount is the sum of those balances.
 * Cancelled and returned orders never count.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

export function orderBalance(o: Order) {
  return isRevenueOrder(o) ? Math.max(0, round2(o.pos?.balance ?? 0)) : 0;
}

export interface CustomerBalance {
  amount: number;
  /** Orders with something still pending, oldest first. */
  orders: Order[];
}

const NONE: CustomerBalance = { amount: 0, orders: [] };

export function customerBalances(orders: Order[]) {
  const map = new Map<string, CustomerBalance>();
  for (const o of orders) {
    const b = orderBalance(o);
    if (b <= 0) continue;
    const cur = map.get(o.customerId) ?? { amount: 0, orders: [] };
    cur.amount = round2(cur.amount + b);
    cur.orders.push(o);
    map.set(o.customerId, cur);
  }
  for (const v of map.values()) v.orders.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    get: (customerId: string) => map.get(customerId) ?? NONE,
    total: round2([...map.values()].reduce((a, v) => a + v.amount, 0)),
    customers: map.size,
  };
}
