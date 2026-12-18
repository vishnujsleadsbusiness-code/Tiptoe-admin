"use client";

import { AlertTriangle, Bell, CheckCheck, CheckCircle2, Info, Trash2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { clearNotifications, markAllNotificationsRead } from "@/store/actions";
import { useNotificationStore } from "@/store/entities";
import type { AppNotification } from "@/types";
import { cn } from "@/utils/cn";
import { timeAgo } from "@/utils/format";
import { Dropdown } from "../ui/Dropdown";

const icon: Record<AppNotification["type"], { Icon: typeof Info; cls: string }> = {
  info: { Icon: Info, cls: "bg-info/10 text-info" },
  success: { Icon: CheckCircle2, cls: "bg-success/10 text-success" },
  warning: { Icon: AlertTriangle, cls: "bg-warning/10 text-warning" },
  danger: { Icon: XCircle, cls: "bg-danger/10 text-danger" },
};

export function Notifications() {
  const router = useRouter();
  const items = useNotificationStore((s) => s.items);
  const update = useNotificationStore((s) => s.update);
  // const setAll = useNotificationStore((s) => s.setAll); // now saved on the server through the actions below
  const unread = items.filter((n) => !n.read).length;

  return (
    <Dropdown
      menuClassName="w-[min(92vw,380px)] p-0"
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
          className={cn(
            "relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-line bg-bg/60 text-muted transition-colors hover:text-fg",
            open && "border-accent/40 text-fg",
          )}
        >
          <Bell className="h-[18px] w-[18px]" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-fg">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-fg">Notifications</p>
              <p className="text-xs text-subtle">{unread ? `${unread} unread` : "You're all caught up"}</p>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={markAllNotificationsRead} /* was: setAll(items.map((n) => ({ ...n, read: true }))) */
                disabled={!unread}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card-2 hover:text-accent disabled:opacity-40"
                title="Mark all as read"
                aria-label="Mark all as read"
              >
                <CheckCheck className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={clearNotifications} /* was: setAll([]) */
                disabled={!items.length}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card-2 hover:text-danger disabled:opacity-40"
                title="Clear all"
                aria-label="Clear all notifications"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto p-1.5">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto h-6 w-6 text-subtle" />
                <p className="mt-2 text-sm text-muted">No notifications</p>
              </div>
            ) : (
              items.slice(0, 20).map((n) => {
                const { Icon, cls } = icon[n.type];
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      update(n.id, { read: true });
                      close();
                      if (n.href) router.push(n.href);
                    }}
                    className="flex w-full cursor-pointer gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-card-2"
                  >
                    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", cls)}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-sm", n.read ? "text-muted" : "font-medium text-fg")}>{n.title}</span>
                        {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                      </span>
                      <span className="block truncate text-xs text-subtle">{n.message}</span>
                      <span className="mt-0.5 block text-[10px] text-subtle/80">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </Dropdown>
  );
}
