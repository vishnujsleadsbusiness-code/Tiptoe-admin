"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useToastStore, type Toast, type ToastType } from "@/store/ui";
import { cn } from "@/utils/cn";

const icons: Record<ToastType, typeof Info> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const tones: Record<ToastType, string> = {
  success: "text-success",
  error: "text-danger",
  info: "text-info",
  warning: "text-warning",
};

function ToastItem({ t, dismiss, fromTop }: { t: Toast; dismiss: (id: string) => void; fromTop?: boolean }) {
  const Icon = icons[t.type];
  return (
    <motion.div
      layout
      initial={fromTop ? { opacity: 0, y: -24, scale: 0.96 } : { opacity: 0, x: 40, scale: 0.96 }}
      animate={fromTop ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1, x: 0, scale: 1 }}
      exit={fromTop ? { opacity: 0, y: -24, scale: 0.96 } : { opacity: 0, x: 40, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-xl border bg-card/95 p-4 shadow-2xl shadow-black/50 backdrop-blur",
        fromTop && t.type === "success" ? "border-success/40" : "border-line",
      )}
      role="status"
    >
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", tones[t.type])} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">{t.title}</p>
        {t.description && <p className="mt-0.5 text-xs leading-relaxed text-muted">{t.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => dismiss(t.id)}
        className="rounded-md p-0.5 text-subtle transition-colors hover:text-fg"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </motion.div>
  );
}

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const topToasts = toasts.filter((t) => t.position === "top");
  const bottomToasts = toasts.filter((t) => t.position !== "top");

  return (
    <>
      <div className="pointer-events-none fixed left-1/2 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 no-print" aria-live="polite">
        <AnimatePresence initial={false}>
          {topToasts.map((t) => (
            <ToastItem key={t.id} t={t} dismiss={dismiss} fromTop />
          ))}
        </AnimatePresence>
      </div>
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 no-print" aria-live="polite">
        <AnimatePresence initial={false}>
          {bottomToasts.map((t) => (
            <ToastItem key={t.id} t={t} dismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
