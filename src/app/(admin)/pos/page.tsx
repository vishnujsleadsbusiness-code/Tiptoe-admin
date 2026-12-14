import type { Metadata } from "next";
import { PosView } from "@/components/pos/PosView";

export const metadata: Metadata = { title: "Point of Sale" };

export default function PosPage() {
  return <PosView />;
}
