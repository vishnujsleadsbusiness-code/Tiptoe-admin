"use client";

import { Menu, Plus, ScanBarcode } from "lucide-react";
import Link from "next/link";
import { useUIStore } from "@/store/ui";
import { cn } from "@/utils/cn";
import { GlobalSearch } from "./GlobalSearch";
import { Notifications } from "./Notifications";
import { ProfileMenu } from "./ProfileMenu";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar() {
  const setMobile = useUIStore((s) => s.setMobileSidebar);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);

  return (
    <header
      className={cn(
        "fixed right-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur-xl transition-[left] duration-300 sm:px-6 no-print",
        collapsed ? "left-0 lg:left-[4.75rem]" : "left-0 lg:left-64",
      )}
    >
      <button
        type="button"
        onClick={() => setMobile(true)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:text-fg lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1">
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-2">
        <Link
          href="/pos"
          className="hidden h-10 items-center gap-2 rounded-xl border border-line px-3.5 text-sm font-medium text-fg transition hover:border-accent/50 lg:inline-flex"
        >
          <ScanBarcode className="h-4 w-4 text-accent" /> New sale
        </Link>
        <Link
          href="/products/new"
          className="hidden h-10 items-center gap-2 rounded-xl bg-accent px-3.5 text-sm font-semibold text-accent-fg transition hover:brightness-110 md:inline-flex"
        >
          <Plus className="h-4 w-4" /> Add Product
        </Link>
        <ThemeToggle />
        <Notifications />
        <ProfileMenu />
      </div>
    </header>
  );
}
