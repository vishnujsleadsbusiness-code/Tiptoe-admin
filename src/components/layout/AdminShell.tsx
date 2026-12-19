"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuthStore } from "@/store/auth";
import { clearLoadedData } from "@/store/sync";
import { useUIStore } from "@/store/ui";
import { cn } from "@/utils/cn";
import { Spinner } from "../ui/states";
import { Breadcrumbs } from "./Breadcrumbs";
import { DataGate } from "./DataGate";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

/** Protected admin layout: redirects to /login when not signed in, and loads the store data from the API. */
export function AdminShell({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isAuthenticated) {
      clearLoadedData(); // signed out: drop the store data from memory
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, pathname, router]);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Redirecting to sign in…" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Sidebar />
      <Topbar />
      <main className={cn("min-h-screen pt-16 transition-[padding] duration-300", collapsed ? "lg:pl-[4.75rem]" : "lg:pl-64")}>
        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          <Breadcrumbs />
          {/* {children} — screens now wait for the store data from the server */}
          <DataGate>{children}</DataGate>
        </div>
      </main>
    </div>
  );
}
