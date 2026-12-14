import type { Metadata } from "next";
import { ProductDetail } from "@/components/products/ProductDetail";

export const metadata: Metadata = { title: "Product Details" };

export default function ProductDetailPage() {
  return <ProductDetail />;
}
