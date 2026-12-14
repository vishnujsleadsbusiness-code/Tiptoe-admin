"use client";

import { Coins, Database, KeyRound, Palette, Percent, Store, Truck, UserRound } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui";
import { cn } from "@/utils/cn";
import { CurrencySection, ShippingSection, TaxSection } from "./CommerceSections";
import { DataSection } from "./DataSection";
import { PasswordSection } from "./PasswordSection";
import { ProfileSection, StoreSection } from "./StoreProfileSections";
import { ThemeSection } from "./ThemeSection";

const TABS = [
  { value: "store", label: "Store information", icon: <Store />, hint: "Name, logo, contact" },
  { value: "profile", label: "Admin profile", icon: <UserRound />, hint: "Your account details" },
  { value: "password", label: "Password", icon: <KeyRound />, hint: "Security" },
  { value: "currency", label: "Currency", icon: <Coins />, hint: "INR formatting" },
  { value: "tax", label: "Tax", icon: <Percent />, hint: "GST configuration" },
  { value: "shipping", label: "Shipping", icon: <Truck />, hint: "Rates & delivery" },
  { value: "theme", label: "Theme", icon: <Palette />, hint: "Look & feel" },
  { value: "data", label: "Data & storage", icon: <Database />, hint: "Export or reset" },
] as const;

type TabValue = (typeof TABS)[number]["value"];

const SECTIONS: Record<TabValue, () => ReactNode> = {
  store: () => <StoreSection />,
  profile: () => <ProfileSection />,
  password: () => <PasswordSection />,
  currency: () => <CurrencySection />,
  tax: () => <TaxSection />,
  shipping: () => <ShippingSection />,
  theme: () => <ThemeSection />,
  data: () => <DataSection />,
};

export function SettingsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: TabValue = TABS.some((t) => t.value === raw) ? (raw as TabValue) : "store";

  const select = (value: TabValue) => router.replace(`${pathname}?tab=${value}`, { scroll: false });

  return (
    <>
      <PageHeader title="Settings" description="Configure your store, account and admin preferences." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-card p-1.5 lg:flex-col">
            {TABS.map((t) => {
              const active = t.value === tab;
              return (
                <li key={t.value} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => select(t.value)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors [&>svg]:h-4 [&>svg]:w-4",
                      active ? "bg-accent/10 text-accent" : "text-muted hover:bg-card-2 hover:text-fg",
                    )}
                  >
                    {t.icon}
                    <span>
                      <span className="block whitespace-nowrap text-sm font-medium">{t.label}</span>
                      <span className="hidden text-[11px] text-subtle lg:block">{t.hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div key={tab} className="min-w-0">
          {SECTIONS[tab]()}
        </div>
      </div>
    </>
  );
}
