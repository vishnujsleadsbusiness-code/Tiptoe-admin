import { cn } from "@/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-[0_0_24px_-4px_rgba(198,255,0,0.55)]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
        <path
          d="M3 16.5c2.2.2 4.4-.4 6.2-1.9l4.6-3.9c1.2-1 2.9-1 4 .1l1.7 1.6c.9.9.9 2.3 0 3.2-1.6 1.5-3.8 2.4-6.1 2.4H5.2A2.2 2.2 0 0 1 3 15.8v.7Z"
          fill="currentColor"
        />
        <path d="M8.5 13.2 10 11M11.2 10.5l1.4-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** `onDark` keeps the wordmark white when placed over photography, in either theme. */
export function Logo({ collapsed, className, onDark }: { collapsed?: boolean; className?: string; onDark?: boolean }) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <LogoMark />
      {!collapsed && (
        <span className="leading-none">
          <span className={cn("block text-[15px] font-bold tracking-[0.18em]", onDark ? "text-white" : "text-fg")}>TIPTOE</span>
          <span className={cn("mt-1 block text-[10px] font-medium uppercase tracking-[0.2em]", onDark ? "text-white/60" : "text-subtle")}>Admin Console</span>
        </span>
      )}
    </span>
  );
}
