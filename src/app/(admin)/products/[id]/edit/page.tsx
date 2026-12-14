import type { Metadata } from "next";
import { ProductEdit } from "@/components/products/ProductEdit";

export const metadata: Metadata = { title: "Edit Product" };

export default function EditProductPage() {
  return <ProductEdit />;
}
