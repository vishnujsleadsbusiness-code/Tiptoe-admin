"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronsLeft, LogOut, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { NAV_GROUPS, NAV_ITEMS } from "@/lib/navigation";
import { logActivity } from "@/store/actions";
import { useAuthStore } from "@/store/auth";
import { useOrderStore, useReviewStore } from "@/store/entities";
import { toast, useUIStore } from "@/store/ui";
import { cn } from "@/utils/cn";
import { Logo } from "./Logo";

function useBadges() {
  const pendingOrders = useOrderStore((s) => s.items.filter((o) => o.channel !== "pos" && o.status === "Pending").length);
  const pendingReviews = useReviewStore((s) => s.items.filter((r) => r.status === "pending").length);
  return { "/orders": pendingOrders, "/reviews": pendingReviews } as Record<string, number>;
}

/** An order detail page belongs to "POS Orders" when the order was an in-store sale. */
function useActivePath(pathname: string) {
  const orderId = pathname.startsWith("/orders/") ? pathname.split("/")[2] : undefined;
  const isPos = useOrderStore((s) => !!orderId && s.items.some((o) => o.id === orderId && o.channel === "pos"));
  return isPos ? "/pos-orders" : pathname;
}

function NavContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);
  const activePath = useActivePath(pathname);
  const badges = useBadges();

  const handleLogout = () => {
    logActivity("auth", "Admin signed out");
    logout();
    toast.success("Signed out", "See you soon!");
    router.replace("/login");
  };

  return (
    <div className="flex h-full flex-col">
      <nav className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-4" aria-label="Main navigation">
        {NAV_GROUPS.filter((g) => NAV_ITEMS.some((n) => n.group === g)).map((group) => (
          <div key={group}>
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle/80">{group}</p>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-line" />
            )}
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((n) => n.group === group).map((item) => {
                const active = activePath === item.href || activePath.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const badge = badges[item.href];
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onNavigate={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                        active ? "text-fg" : "text-muted hover:bg-fg/[0.04] hover:text-fg",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active"
                          className="absolute inset-0 rounded-xl border border-accent/20 bg-accent/[0.08]"
                          transition={{ type: "spring", stiffness: 420, damping: 36 }}
                        />
                      )}
                      {active && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-accent" />}
                      <Icon className={cn("relative h-[1.125rem] w-[1.125rem] shrink-0", active ? "text-accent" : "group-hover:text-fg")} />
                      {!collapsed && <span className="relative flex-1 truncate">{item.label}</span>}
                      {badge > 0 &&
                        (collapsed ? (
                          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" />
                        ) : (
                          <span className="relative rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">{badge}</span>
                        ))}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? "Logout" : undefined}
          className={cn(
            "flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-danger/10 hover:text-danger",
            collapsed && "justify-center px-0",
          )}
        >
          <LogOut className="h-[1.125rem] w-[1.125rem]" />
          {!collapsed && "Logout"}
        </button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggle = useUIStore((s) => s.toggleSidebar);
  const mobileOpen = useUIStore((s) => s.mobileSidebarOpen);
  const setMobile = useUIStore((s) => s.setMobileSidebar);
  const pathname = usePathname();

  useEffect(() => {
    setMobile(false);
  }, [pathname, setMobile]);

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-sidebar transition-[width] duration-300 ease-out lg:flex no-print",
          collapsed ? "w-[4.75rem]" : "w-64",
        )}
      >
        <div className={cn("flex h-16 items-center border-b border-line px-4", collapsed ? "justify-center" : "justify-between")}>
          <Link href="/dashboard" aria-label="TIPTOE dashboard">
            <Logo collapsed={collapsed} />
          </Link>
        </div>
        <NavContent collapsed={collapsed} />
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-20 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-muted shadow-lg transition-colors hover:border-accent/50 hover:text-accent"
        >
          <ChevronsLeft className={cn("h-3.5 w-3.5 transition-transform duration-300", collapsed && "rotate-180")} />
        </button>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobile(false)}
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-line bg-sidebar"
            >
              <div className="flex h-16 items-center justify-between border-b border-line px-4">
                <Logo />
                <button
                  type="button"
                  onClick={() => setMobile(false)}
                  className="rounded-lg p-2 text-muted hover:bg-card-2 hover:text-fg"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavContent collapsed={false} onNavigate={() => setMobile(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
