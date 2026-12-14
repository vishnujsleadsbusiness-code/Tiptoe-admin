import { useMemo } from "react";
import { encodeCode128, sanitizeBarcodeText } from "@/lib/barcode";
import { cn } from "@/utils/cn";

interface BarcodeProps {
  value: string;
  /** Bar height in modules (1 module = narrowest bar). */
  height?: number;
  showText?: boolean;
  className?: string;
  /** Fill the parent box (fixed label areas). Bars stretch evenly, so it still scans. Use with showText={false}. */
  stretch?: boolean;
}

/** Code 128 barcode rendered as crisp SVG: scannable on screen and in print. Always black on white. */
export function Barcode({ value, height = 48, showText = true, className, stretch }: BarcodeProps) {
  const { bars, width } = useMemo(() => {
    const widths = encodeCode128(value);
    const quiet = 10;
    let x = quiet;
    const rects: { x: number; w: number }[] = [];
    widths.forEach((w, i) => {
      if (i % 2 === 0) rects.push({ x, w });
      x += w;
    });
    return { bars: rects, width: x + quiet };
  }, [value]);

  const textH = showText ? 14 : 0;
  return (
    <svg
      viewBox={`0 0 ${width} ${height + textH}`}
      className={cn("block w-full bg-white", stretch ? "h-full" : "h-auto", className)}
      preserveAspectRatio={stretch ? "none" : undefined}
      role="img"
      aria-label={`Barcode ${value}`}
      shapeRendering="crispEdges"
    >
      <rect width={width} height={height + textH} fill="#fff" />
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={height} fill="#000" />
      ))}
      {showText && (
        <text
          x={width / 2}
          y={height + 11}
          textAnchor="middle"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="10"
          fill="#000"
        >
          {sanitizeBarcodeText(value)}
        </text>
      )}
    </svg>
  );
}
