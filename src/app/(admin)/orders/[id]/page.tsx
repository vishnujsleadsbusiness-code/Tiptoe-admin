import type { Metadata } from "next";
import { OrderDetail } from "@/components/orders/OrderDetail";

export const metadata: Metadata = { title: "Order details" };

export default function OrderDetailPage() {
  return <OrderDetail />;
}
