"use client";

import { Footprints, Star } from "lucide-react";
import { useState } from "react";
import { resolveImage } from "@/lib/art";
import { cn } from "@/utils/cn";
import { initials } from "@/utils/format";

interface ImgProps {
  src?: string | null;
  alt: string;
  className?: string;
  fit?: "cover" | "contain";
}

/** Renders stored images (art tokens, data URLs or URLs) with a graceful fallback. */
export function Img({ src, alt, className, fit = "cover" }: ImgProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolved = resolveImage(src);
  if (!resolved || failedSrc === resolved) {
    return (
      <div className={cn("flex items-center justify-center bg-gradient-to-br from-card-2 to-bg text-subtle", className)} aria-label={alt}>
        <Footprints className="h-1/3 max-h-8 w-1/3 max-w-8" />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(resolved)}
      className={cn(fit === "cover" ? "object-cover" : "object-contain", className)}
    />
  );
}

const AVATAR_COLORS = [
  "from-lime-300/90 to-lime-500/90 text-black",
  "from-sky-400/90 to-blue-600/90 text-white",
  "from-fuchsia-400/90 to-pink-600/90 text-white",
  "from-amber-300/90 to-orange-500/90 text-black",
  "from-emerald-300/90 to-teal-600/90 text-black",
  "from-violet-400/90 to-indigo-600/90 text-white",
];

export function Avatar({ name, src, size = 36, className }: { name: string; src?: string; size?: number; className?: string }) {
  const hash = Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0);
  if (src) {
    return (
      <span style={{ width: size, height: size }} className={cn("inline-block shrink-0 overflow-hidden rounded-full", className)}>
        <Img src={src} alt={name} className="h-full w-full" />
      </span>
    );
  }
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold",
        AVATAR_COLORS[hash % AVATAR_COLORS.length],
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function Rating({ value, size = 14, showValue }: { value: number; size?: number; showValue?: boolean }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i < Math.round(value) ? "fill-warning text-warning" : "fill-transparent text-line"}
        />
      ))}
      {showValue && <span className="ml-1 text-xs font-medium text-muted">{value.toFixed(1)}</span>}
    </span>
  );
}

export function ColorDot({ hex, title, className }: { hex: string; title?: string; className?: string }) {
  return (
    <span
      title={title}
      className={cn("inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-white/20", className)}
      style={{ background: hex }}
    />
  );
}
