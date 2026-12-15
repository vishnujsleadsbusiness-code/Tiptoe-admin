"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useSettingsStore } from "@/store/settings";
import { cn } from "@/utils/cn";

/** Day / Night mode switch shown in the top bar. */
export function ThemeToggle({ className }: { className?: string }) {
  const mode = useSettingsStore((s) => s.settings.theme.mode ?? "light"); // was ?? "dark"
  const updateSection = useSettingsStore((s) => s.updateSection);
  const dark = mode === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={() => updateSection("theme", { mode: dark ? "light" : "dark" })}
      aria-label={label}
      title={label}
      className={cn(
        "relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-line bg-bg/60 text-muted transition-colors hover:border-accent/40 hover:text-fg",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={mode}
          initial={{ y: 14, opacity: 0, rotate: -40 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: -14, opacity: 0, rotate: 40 }}
          transition={{ duration: 0.2 }}
        >
          {dark ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
