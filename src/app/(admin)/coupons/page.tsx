import type { Metadata } from "next";
import { CouponsPage } from "@/components/coupons/CouponsPage";

export const metadata: Metadata = { title: "Coupons" };

export default function Page() {
  return <CouponsPage />;
}
