import type { Coupon } from "@/types";

export type CouponStatus = "active" | "inactive" | "expired";

export function couponStatus(c: Coupon, now = Date.now()): CouponStatus {
  if (new Date(c.expiryDate).getTime() < now) return "expired";
  return c.active ? "active" : "inactive";
}

export function daysUntil(iso: string, now = Date.now()) {
  return Math.ceil((new Date(iso).getTime() - now) / 86_400_000);
}

export function generateCouponCode() {
  const words = ["SOLE", "STRIDE", "KICKS", "RUN", "VOLT", "STEP", "SPRINT", "COURT"];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(Math.random() * 90 + 10);
  const tail = Math.random().toString(36).slice(2, 4).toUpperCase().replace(/[^A-Z0-9]/g, "X");
  return `${word}${num}${tail}`;
}
