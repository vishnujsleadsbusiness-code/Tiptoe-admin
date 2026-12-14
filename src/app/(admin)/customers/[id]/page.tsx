import type { Metadata } from "next";
import { CustomerProfile } from "@/components/customers/CustomerProfile";

export const metadata: Metadata = { title: "Customer profile" };

export default function CustomerProfilePage() {
  return <CustomerProfile />;
}
