"use client";

import { ScanBarcode, Tag } from "lucide-react";
import { ButtonLink, Card, CardBody, CardHeader } from "@/components/ui";
import { Barcode } from "@/components/ui/Barcode";
import type { Product } from "@/types";

/** Product barcode with shortcuts to print labels (Barcodes module) and to sell it at the POS. */
export function BarcodeCard({ product }: { product: Product }) {
  return (
    <Card>
      <CardHeader
        icon={<ScanBarcode />}
        title="Barcode"
        description="Scan at the POS to add this product. Size labels add the exact size."
        action={
          <ButtonLink href="/pos" variant="ghost" size="sm">
            Sell in POS
          </ButtonLink>
        }
      />
      <CardBody>
        <div className="mx-auto max-w-xs overflow-hidden rounded-xl border border-line bg-white p-3">
          <Barcode value={product.sku} height={56} />
        </div>
        <ButtonLink href={`/barcodes?product=${product.id}`} variant="secondary" className="mt-4 w-full" icon={<Tag className="h-4 w-4" />}>
          Print barcode labels
        </ButtonLink>
      </CardBody>
    </Card>
  );
}
