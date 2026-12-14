"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { LOGIN_PHOTO } from "@/lib/art";
import { useAuthStore } from "@/store/auth";
import { Logo } from "../layout/Logo";
import { ThemeToggle } from "../layout/ThemeToggle";

const STATS = [
  ["32+", "Products"],
  ["380+", "Orders"],
  ["48", "Customers"],
] as const;

export function AuthLayout({ children, redirectIfAuthed = true }: { children: ReactNode; redirectIfAuthed?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const router = useRouter();

  useEffect(() => {
    if (redirectIfAuthed && isAuthenticated) router.replace("/dashboard");
  }, [isAuthenticated, redirectIfAuthed, router]);

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel: real photography with the TIPTOE wordmark */}
      <div className="relative hidden overflow-hidden bg-black lg:block">
        <motion.img
          src={LOGIN_PHOTO}
          alt="TIPTOE sneakers collection"
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent" />

        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo onDark />

          <div>
            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
              className="select-none text-[clamp(4.5rem,10vw,9rem)] font-black leading-[0.85] tracking-[-0.04em] text-white"
            >
              TIPTOE<span style={{ color: "var(--color-accent)" }}>.</span>
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.35, ease: "easeOut" }}
              className="mt-6 max-w-md"
            >
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Premium footwear store
              </p>
              <h2 className="mt-4 text-2xl font-semibold leading-snug tracking-tight text-white">
                Run your footwear store from <span style={{ color: "var(--color-accent)" }}>one console.</span>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Products, inventory, orders, customers and storefront content, all in one workspace.
              </p>
              <div className="mt-8 flex gap-10">
                {STATS.map(([v, l]) => (
                  <div key={l}>
                    <p className="text-xl font-semibold text-white">{v}</p>
                    <p className="text-xs text-white/60">{l}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          <p className="text-[10px] text-white/40">Photo: Unsplash</p>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-col lg:items-center lg:justify-center">
        {/* Mobile / tablet photo header */}
        <div className="relative h-52 overflow-hidden bg-black sm:h-64 lg:hidden">
          <img src={LOGIN_PHOTO} alt="TIPTOE sneakers collection" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/20" />
          <div className="relative flex h-full flex-col justify-between p-5 sm:p-8">
            <Logo onDark />
            <p className="text-5xl font-black leading-none tracking-[-0.04em] text-white sm:text-6xl">
              TIPTOE<span style={{ color: "var(--color-accent)" }}>.</span>
            </p>
          </div>
        </div>

        <ThemeToggle className="absolute right-4 top-4 z-10 bg-card/90 backdrop-blur lg:right-5 lg:top-5" />
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="mx-auto w-full max-w-md px-5 py-8 sm:px-10 sm:py-12 lg:px-0"
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}
