import type { Metadata } from "next";
import { BannersPage } from "@/components/banners/BannersPage";

export const metadata: Metadata = { title: "Banners" };

export default function Page() {
  return <BannersPage />;
}
