import type { Metadata } from "next";
import { PosOrdersList } from "@/components/orders/PosOrdersList";

export const metadata: Metadata = { title: "POS Orders" };

export default function PosOrdersPage() {
  return <PosOrdersList />;
}
