"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/utils/cn";

export interface DropdownItem {
  label: ReactNode;
  icon?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
}

interface DropdownProps {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  items?: DropdownItem[];
  children?: ReactNode | ((close: () => void) => ReactNode);
  align?: "left" | "right";
  className?: string;
  menuClassName?: string;
}

/**
 * Menu rendered in a portal with fixed positioning, so it is never clipped by
 * scrollable containers (e.g. tables). Flips upward when there's no room below.
 */
export function Dropdown({ trigger, items, children, align = "right", className, menuClassName }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({});
  const [placement, setPlacement] = useState<"down" | "up">("down");
  const anchorRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  // Reset on route hide (Activity) so menus never reappear open.
  useLayoutEffect(() => () => setOpen(false), []);

  const position = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const menuH = menuRef.current?.offsetHeight ?? 240;
    const spaceBelow = window.innerHeight - r.bottom;
    const up = spaceBelow < menuH + 16 && r.top > spaceBelow;
    setPlacement(up ? "up" : "down");
    const vw = window.innerWidth;
    const menuW = menuRef.current?.offsetWidth ?? 0;
    const s: CSSProperties = { position: "fixed", zIndex: 90, maxWidth: "calc(100vw - 16px)" };
    if (up) s.bottom = window.innerHeight - r.top + 8;
    else s.top = r.bottom + 8;
    if (align === "right") {
      // keep the whole menu on screen: shift it right if it would spill past the left edge
      const right = Math.max(8, vw - r.right);
      s.right = menuW && vw - right - menuW < 8 ? Math.max(8, vw - menuW - 8) : right;
    } else {
      const left = Math.max(8, r.left);
      s.left = menuW && left + menuW > vw - 8 ? Math.max(8, vw - menuW - 8) : left;
    }
    setStyle(s);
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    position();
    // re-measure once the menu has rendered and its height is known
    const id = requestAnimationFrame(position);
    return () => cancelAnimationFrame(id);
  }, [open, position]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, close]);

  return (
    <div ref={anchorRef} className={cn("relative inline-block", className)} onClick={(e) => e.stopPropagation()}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                style={style}
                initial={{ opacity: 0, y: placement === "down" ? -6 : 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: placement === "down" ? -4 : 4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "min-w-44 overflow-hidden rounded-xl border border-line bg-card p-1 shadow-2xl shadow-black/50",
                  align === "right" ? "origin-top-right" : "origin-top-left",
                  menuClassName,
                )}
                role="menu"
              >
                {typeof children === "function" ? children(close) : children}
                {items?.map((item, i) =>
                  item.divider ? (
                    <div key={i} className="my-1 h-px bg-line" />
                  ) : (
                    <button
                      key={i}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={() => {
                        close();
                        item.onClick?.();
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 [&>svg]:h-4 [&>svg]:w-4",
                        item.danger ? "text-danger hover:bg-danger/10" : "text-muted hover:bg-card-2 hover:text-fg",
                      )}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ),
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
