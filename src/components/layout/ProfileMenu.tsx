"use client";

import { ChevronDown, LogOut } from "lucide-react";
// Phase 1: Settings shortcuts are hidden (see below).
// import { KeyRound, Settings, Store, UserRound } from "lucide-react";
// import Link from "next/link";
import { useRouter } from "next/navigation";
import { logActivity } from "@/store/actions";
import { useAuthStore } from "@/store/auth";
import { useSettingsStore } from "@/store/settings";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
import { Dropdown } from "../ui/Dropdown";
import { Avatar } from "../ui/media";

export function ProfileMenu() {
  const router = useRouter();
  const profile = useSettingsStore((s) => s.settings.profile);
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = () => {
    logActivity("auth", "Admin signed out");
    logout();
    toast.success("Signed out", "See you soon!");
    router.replace("/login");
  };

  // Phase 1: used by the hidden Settings shortcuts.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const link = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-card-2 hover:text-fg [&>svg]:h-4 [&>svg]:w-4";

  return (
    <Dropdown
      menuClassName="w-64"
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label="Open profile menu"
          className={cn(
            "flex cursor-pointer items-center gap-2.5 rounded-xl border border-transparent py-1 pl-1 pr-2 transition-colors hover:border-line hover:bg-card",
            open && "border-line bg-card",
          )}
        >
          <Avatar name={profile.name} src={profile.avatar || undefined} size={34} />
          <span className="hidden text-left leading-tight md:block">
            <span className="block max-w-32 truncate text-sm font-medium text-fg">{profile.name}</span>
            <span className="block text-[11px] text-subtle">{profile.role}</span>
          </span>
          <ChevronDown className={cn("hidden h-4 w-4 text-subtle transition-transform md:block", open && "rotate-180")} />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-2">
            <Avatar name={profile.name} src={profile.avatar || undefined} size={40} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{profile.name}</p>
              <p className="truncate text-xs text-subtle">{profile.email}</p>
            </div>
          </div>
          {/* Phase 1: Settings is hidden, so its shortcuts are commented out.
          <div className="py-1">
            <Link href="/settings?tab=profile" onClick={close} className={link}>
              <UserRound /> My Profile
            </Link>
            <Link href="/settings?tab=password" onClick={close} className={link}>
              <KeyRound /> Change Password
            </Link>
            <Link href="/settings?tab=store" onClick={close} className={link}>
              <Store /> Store Settings
            </Link>
            <Link href="/settings" onClick={close} className={link}>
              <Settings /> All Settings
            </Link>
          </div>
          */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                close();
                handleLogout();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger transition-colors hover:bg-danger/10"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </>
      )}
    </Dropdown>
  );
}
