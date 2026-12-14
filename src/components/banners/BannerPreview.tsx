"use client";

import { ArrowRight } from "lucide-react";
import { Img } from "@/components/ui";
import { cn } from "@/utils/cn";

interface BannerPreviewProps {
  mode: "desktop" | "mobile";
  title?: string;
  subtitle?: string;
  description?: string;
  buttonLabel?: string;
  desktopImage?: string;
  mobileImage?: string;
  className?: string;
  compact?: boolean;
}

/** Storefront-style hero preview of a banner. */
export function BannerPreview({ mode, title, subtitle, description, buttonLabel, desktopImage, mobileImage, className, compact }: BannerPreviewProps) {
  const mobile = mode === "mobile";
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-line bg-bg",
        mobile ? "mx-auto aspect-[3/4] w-full max-w-[260px]" : "aspect-[8/3] w-full",
        className,
      )}
    >
      <Img src={mobile ? mobileImage : desktopImage} alt={title || "Banner preview"} className="absolute inset-0 h-full w-full" />
      <div
        className={cn(
          "absolute inset-0",
          mobile ? "bg-gradient-to-b from-black/85 via-black/45 to-black/10" : "bg-gradient-to-r from-black/90 via-black/60 to-black/5",
        )}
      />
      <div className={cn("absolute flex flex-col", mobile ? "inset-x-4 top-5" : "inset-y-0 left-0 w-3/5 justify-center px-[5%]")}>
        {subtitle && (
          <span className={cn("font-semibold uppercase tracking-[0.2em] text-[var(--color-accent)]", compact ? "text-[8px]" : "text-[10px]")}>{subtitle}</span>
        )}
        <h3
          className={cn(
            "mt-1 font-bold leading-tight tracking-tight text-white",
            compact ? "text-sm" : mobile ? "text-xl" : "text-2xl sm:text-3xl",
          )}
        >
          {title || "Banner title"}
        </h3>
        {description && !compact && <p className={cn("mt-1.5 line-clamp-2 text-white/70", mobile ? "text-[11px]" : "text-xs sm:text-sm")}>{description}</p>}
        {buttonLabel && (
          <span
            className={cn(
              "mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-accent font-semibold text-accent-fg",
              compact ? "px-2 py-0.5 text-[8px]" : "px-3.5 py-1.5 text-[11px]",
            )}
          >
            {buttonLabel} <ArrowRight className={compact ? "h-2 w-2" : "h-3 w-3"} />
          </span>
        )}
      </div>
    </div>
  );
}
