"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

type Tone = "accent" | "info" | "success" | "warning" | "danger" | "violet";

const toneClasses: Record<Tone, string> = {
  accent: "bg-accent/10 text-accent",
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  violet: "bg-violet/10 text-violet",
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: Tone;
  delta?: number;
  hint?: string;
  href?: string;
  index?: number;
  highlight?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- highlight is kept for restoring the tinted style
export function StatCard({ label, value, icon, tone = "accent", delta, hint, href, index = 0, highlight }: StatCardProps) {
  const content = (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35, ease: "easeOut" }}
      className={cn(
        "group relative h-full overflow-hidden rounded-2xl border p-3.5 transition-all duration-300 sm:p-5",
        // The highlight style (lime-tinted card) is switched off so every card looks the same (plain white card).
        // To restore it: highlight ? "border-accent/30 bg-[radial-gradient(120%_120%_at_100%_0%,rgba(198,255,0,0.16),transparent_55%),var(--color-card)]" : "border-line bg-card hover:border-line/80",
        "border-line bg-card hover:border-line/80",
        href && "hover:-translate-y-0.5 hover:border-accent/30",
      )}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase leading-snug tracking-wider text-muted sm:text-xs">{label}</p>
          <p className="mt-2 truncate text-lg font-semibold tracking-tight text-fg sm:mt-2.5 sm:text-2xl">{value}</p>
        </div>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 sm:rounded-xl [&>svg]:h-4 [&>svg]:w-4 sm:[&>svg]:h-5 sm:[&>svg]:w-5", toneClasses[tone])}>
          {icon}
        </span>
      </div>
      {(delta !== undefined || hint) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:mt-3 sm:text-xs">
          {delta !== undefined && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium",
                delta >= 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
              )}
            >
              {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(delta).toFixed(1)}%
            </span>
          )}
          {hint && <span className="truncate text-subtle">{hint}</span>}
        </div>
      )}
    </motion.div>
  );
  return href ? (
    <Link href={href} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 rounded-2xl">
      {content}
    </Link>
  ) : (
    content
  );
}
