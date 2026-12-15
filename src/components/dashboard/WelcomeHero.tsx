"use client";

import { motion } from "framer-motion";
import { /* ArrowRight, */ CalendarDays /* , ChartColumn, Plus, ShoppingBag */ } from "lucide-react"; // banner buttons removed
import Link from "next/link";

// const HERO_PHOTO = "/images/banners/runner-2.jpg"; // banner photo removed

interface WelcomeHeroProps {
  greeting: string;
  firstName: string;
  dateLabel: string;
  pending: number;
  lowStock: number;
  /** Removed from the banner (today's numbers are in the Today cards below it). Kept optional for restoring. */
  snapshot?: { label: string; value: string }[];
}

/**
 * Branded welcome banner at the top of the dashboard.
 * It keeps its own dark, on-brand palette in both light and dark mode.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- phase 1: the pending-orders text and snapshot boxes are commented out; the props are kept for restoring them.
export function WelcomeHero({ greeting, firstName, dateLabel, pending, lowStock, snapshot }: WelcomeHeroProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1016] text-white"
    >
      {/* Banner photo removed (kept here, commented, to restore):
      <motion.img
        src={HERO_PHOTO}
        alt=""
        aria-hidden
        initial={{ opacity: 0, scale: 1.06 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: "easeOut" }}
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover opacity-60 sm:opacity-80 lg:w-[62%]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1016] via-[#0d1016]/70 to-[#0d1016]/30 lg:bg-gradient-to-r lg:from-[#0d1016] lg:from-40% lg:via-[#0d1016]/70 lg:via-60% lg:to-transparent" />
      */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_80%_at_85%_20%,color-mix(in_oklab,var(--color-accent)_18%,transparent),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:36px_36px]" />
      <span className="pointer-events-none absolute -bottom-6 right-4 select-none text-[120px] font-black leading-none tracking-tighter text-white/[0.035] sm:text-[160px]">
        TIPTOE
      </span>

      <div className="relative grid gap-6 p-6 sm:p-8" /* was lg:grid-cols-[1.3fr_1fr] lg:items-center (text + snapshot boxes) */>
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/70">
            <CalendarDays className="h-3.5 w-3.5" /> {dateLabel}
          </p>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-[32px] sm:leading-tight">
            {greeting}, <span className="text-[var(--color-accent)]">{firstName}</span>
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/65">
            You have{" "}
            {/* Phase 1: pending orders are hidden from the dashboard.
            <span className="font-semibold text-white">
              {pending} pending {pending === 1 ? "order" : "orders"}
            </span>{" "}
            and{" "}
            */}
            {/* Phase 1: Inventory is hidden, so this links to Products. <Link href="/inventory"> */}
            <Link href="/products" className="font-semibold text-white underline decoration-[var(--color-accent)] decoration-2 underline-offset-4">
              {lowStock} {lowStock === 1 ? "product" : "products"} running low
            </Link>
            . Here&apos;s your store at a glance.
          </p>

          {/* Banner buttons removed: Add product and New sale are in the top bar (top right), Reports is in the menu.
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href="/products/new"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-[#090b10] transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" /> Add product
            </Link>
            (Phase 1: Online Orders is hidden; "Manage orders" (href="/orders") replaced by New sale.)
            <Link
              href="/pos"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-white backdrop-blur transition hover:bg-white/10"
            >
              <ShoppingBag className="h-4 w-4" /> New sale
            </Link>
            <Link
              href="/reports"
              className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-white/70 transition hover:text-white"
            >
              <ChartColumn className="h-4 w-4" /> Reports <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          */}
        </div>

        {/* Snapshot boxes (Today, Orders today, AOV · 30d) removed from the banner; today's numbers are in the Today cards.
        <div className="relative">
          <div className="relative grid grid-cols-3 gap-2 lg:mt-32">
            {snapshot.map((s) => (
              <div key={s.label} className="min-w-0 rounded-2xl border border-white/10 bg-black/35 p-3 backdrop-blur-md">
                <p className="text-[10px] font-medium uppercase tracking-wider text-white/50">{s.label}</p>
                <p className="mt-1 truncate text-lg font-semibold tabular-nums">{s.value}</p>
              </div>
            ))}
          </div>
        </div>
        */}
      </div>
    </motion.section>
  );
}
