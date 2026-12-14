/**
 * Barcodes for the POS.
 *
 * Labels use Code 128 (set B), which any USB/Bluetooth scanner and the camera scanner read.
 * Two kinds of code are printed:
 *   - product code:  the SKU, e.g. "SV-STR-1001"
 *   - variant code:  SKU + size, e.g. "SV-STR-1001-9", so one scan picks the size too.
 */
import type { Product } from "@/types";

// Code 128 bar/space widths for symbol values 0–106 (106 = stop, 7 elements). Public standard table.
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
const START_B = 104;
const STOP = 106;

/** Printable ASCII only (Code 128 set B). Other characters are dropped. */
export function sanitizeBarcodeText(text: string) {
  return Array.from(text)
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126)
    .join("");
}

/** Encodes text as Code 128-B and returns alternating bar/space widths (starting with a bar), in modules. */
export function encodeCode128(text: string): number[] {
  const clean = sanitizeBarcodeText(text);
  const values = Array.from(clean, (ch) => ch.charCodeAt(0) - 32);
  const checksum = values.reduce((sum, v, i) => sum + v * (i + 1), START_B) % 103;
  return [START_B, ...values, checksum, STOP].flatMap((v) => Array.from(PATTERNS[v], Number));
}

/* ---------------- Scan codes ---------------- */

const norm = (s: string) => s.trim().toUpperCase();

export function variantCode(sku: string, size: string) {
  return sanitizeBarcodeText(`${sku}-${size}`.replace(/\s+/g, ""));
}

export interface ScanMatch {
  product: Product;
  /** Size encoded in the barcode, when it was a variant code. */
  size?: string;
}

/** Resolves a scanned or typed code to a product (and size). Case-insensitive. */
export function matchScanCode(code: string, products: Product[]): ScanMatch | null {
  const c = norm(code);
  if (!c) return null;
  const exact = products.find((p) => norm(p.sku) === c);
  if (exact) return { product: exact };
  for (const p of products) {
    const sku = norm(p.sku);
    if (!c.startsWith(`${sku}-`)) continue;
    const rest = c.slice(sku.length + 1);
    const size = p.sizes.find((s) => norm(s).replace(/\s+/g, "") === rest);
    if (size) return { product: p, size };
  }
  return null;
}
