import type { Metadata } from "next";
import { BarcodesView } from "@/components/barcodes/BarcodesView";

export const metadata: Metadata = { title: "Barcodes & Labels" };

export default function BarcodesPage() {
  return <BarcodesView />;
}
