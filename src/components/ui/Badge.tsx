import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "violet";

const tones: Record<Tone, string> = {
  neutral: "bg-fg/5 text-muted border-fg/10",
  accent: "bg-accent/10 text-accent border-accent/25",
  success: "bg-success/10 text-success border-success/25",
  warning: "bg-warning/10 text-warning border-warning/25",
  danger: "bg-danger/10 text-danger border-danger/25",
  info: "bg-info/10 text-info border-info/25",
  violet: "bg-violet/10 text-violet border-violet/25",
};

const dots: Record<Tone, string> = {
  neutral: "bg-muted",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  violet: "bg-violet",
};

interface BadgeProps {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}

export function Badge({ tone = "neutral", dot, children, className, icon }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5",
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} />}
      {icon}
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  // order
  pending: "warning",
  confirmed: "info",
  processing: "violet",
  shipped: "info",
  "out for delivery": "accent",
  delivered: "success",
  cancelled: "danger",
  returned: "neutral",
  // payment
  paid: "success",
  failed: "danger",
  refunded: "neutral",
  // generic
  active: "success",
  inactive: "neutral",
  blocked: "danger",
  published: "success",
  draft: "neutral",
  approved: "success",
  rejected: "danger",
  expired: "danger",
  "in stock": "success",
  "low stock": "warning",
  "out of stock": "danger",
  scheduled: "info",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_TONES[status.toLowerCase()] ?? "neutral";
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <Badge tone={tone} dot className={className}>
      {label}
    </Badge>
  );
}
