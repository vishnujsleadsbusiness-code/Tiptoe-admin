"use client";

import { motion } from "framer-motion";
import { Check, Circle, PackageCheck, RotateCcw, Truck, XCircle } from "lucide-react";
import type { Order, OrderStatus } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";
import { ORDER_FLOW } from "./orderUtils";

const ICONS: Partial<Record<OrderStatus, typeof Check>> = {
  Shipped: Truck,
  "Out for Delivery": Truck,
  Delivered: PackageCheck,
  Cancelled: XCircle,
  Returned: RotateCcw,
};

export function OrderTimeline({ order }: { order: Order }) {
  const done = order.timeline;
  const active = !["Delivered", "Cancelled", "Returned"].includes(order.status);
  const reached = new Set(done.map((d) => d.status));
  const upcoming = active ? ORDER_FLOW.filter((s) => !reached.has(s) && ORDER_FLOW.indexOf(s) > ORDER_FLOW.indexOf(order.status)) : [];

  const steps = [
    ...done.map((d, i) => ({ status: d.status, date: d.date, note: d.note, state: i === done.length - 1 ? "current" : "done" })),
    ...upcoming.map((s) => ({ status: s, date: undefined, note: undefined, state: "upcoming" })),
  ];

  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const Icon = ICONS[s.status] ?? Check;
        const last = i === steps.length - 1;
        const isCurrent = s.state === "current";
        const isUpcoming = s.state === "upcoming";
        const isBad = s.status === "Cancelled" || s.status === "Returned";
        return (
          <motion.li
            key={`${s.status}-${i}`}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.06 }}
            className="relative flex gap-4 pb-6 last:pb-0"
          >
            {!last && (
              <span
                className={cn("absolute left-[15px] top-8 h-[calc(100%-24px)] w-px", isUpcoming || steps[i + 1]?.state === "upcoming" ? "border-l border-dashed border-line" : "bg-accent/40")}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                isUpcoming && "border-line bg-card-2 text-subtle",
                !isUpcoming && !isCurrent && "border-accent/40 bg-accent/10 text-accent",
                isCurrent && !isBad && "border-accent bg-accent text-accent-fg shadow-[0_0_0_4px_rgba(198,255,0,0.12)]",
                isCurrent && isBad && "border-danger bg-danger text-white shadow-[0_0_0_4px_rgba(239,68,68,0.15)]",
              )}
            >
              {isUpcoming ? <Circle className="h-3 w-3" /> : <Icon className="h-4 w-4" />}
              {isCurrent && active && <span className="absolute inset-0 animate-ping rounded-full bg-accent/30" />}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className={cn("text-sm font-medium", isUpcoming ? "text-subtle" : "text-fg")}>{s.status}</p>
                {s.date && <p className="text-[11px] text-subtle">{formatDate(s.date, true)}</p>}
              </div>
              {s.note && <p className="mt-0.5 text-xs text-muted">{s.note}</p>}
              {isUpcoming && <p className="mt-0.5 text-xs text-subtle/70">Pending</p>}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
