import type { Order, OrderStatus } from "@/types";

export const ORDER_FLOW: OrderStatus[] = ["Pending", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"];

/** Allowed manual transitions from each status. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  Pending: ["Confirmed", "Processing", "Cancelled"],
  Confirmed: ["Processing", "Shipped", "Cancelled"],
  Processing: ["Shipped", "Cancelled"],
  Shipped: ["Out for Delivery", "Delivered", "Cancelled"],
  "Out for Delivery": ["Delivered", "Returned", "Cancelled"],
  Delivered: ["Returned"],
  Cancelled: [],
  Returned: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus) {
  return NEXT_STATUSES[from].includes(to);
}

export function canCancel(status: OrderStatus) {
  return NEXT_STATUSES[status].includes("Cancelled");
}

export function isTerminal(status: OrderStatus) {
  return status === "Cancelled" || status === "Returned" || status === "Delivered";
}

export function orderQuantity(o: Order) {
  return o.items.reduce((a, it) => a + it.quantity, 0);
}

export function orderSearchText(o: Order) {
  return `${o.number} ${o.customerName} ${o.customerEmail} ${o.customerPhone}`;
}

export function orderToCsvRow(o: Order) {
  return {
    "Order ID": o.number,
    Date: new Date(o.createdAt).toISOString().slice(0, 10),
    Customer: o.customerName,
    Email: o.customerEmail,
    Phone: o.customerPhone,
    Items: o.items.map((i) => `${i.name} (${i.size}/${i.color}) x${i.quantity}`).join("; "),
    Quantity: orderQuantity(o),
    Subtotal: o.subtotal,
    Discount: o.discount,
    Tax: o.tax,
    Shipping: o.shipping,
    Total: o.total,
    Coupon: o.couponCode ?? "",
    "Payment Method": o.paymentMethod,
    "Payment Status": o.paymentStatus,
    "Order Status": o.status,
    City: o.shippingAddress.city,
    State: o.shippingAddress.state,
  };
}
