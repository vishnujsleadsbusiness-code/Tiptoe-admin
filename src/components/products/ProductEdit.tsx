"use client";

import { ArrowLeft, PackageSearch } from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { ButtonLink, Card, EmptyState } from "@/components/ui";
import { useProductStore } from "@/store/entities";
import { ProductForm } from "./ProductForm";

export function ProductEdit() {
  const { id } = useParams<{ id: string }>();
  const products = useProductStore((s) => s.items);
  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);

  if (!product) {
    return (
      <Card>
        <EmptyState
          icon={<PackageSearch />}
          title="Product not found"
          description="This product may have been deleted or the link is incorrect."
          action={
            <ButtonLink href="/products" size="sm" icon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to products
            </ButtonLink>
          }
        />
      </Card>
    );
  }
  // key ensures the form re-initialises if navigating between products
  return <ProductForm key={product.id} product={product} />;
}
