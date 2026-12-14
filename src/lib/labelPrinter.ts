import { encodeCode128 } from "./barcode";

/* ------------------------------------------------------------------ */
/* Label stock                                                         */
/* ------------------------------------------------------------------ */

export interface LabelSheet {
  cols: number;
  rows: number;
  /** Page margins and gaps between labels, in mm (A4 portrait). */
  marginTop: number;
  marginLeft: number;
  gapX: number;
  gapY: number;
}

export interface LabelTemplate {
  id: string;
  name: string;
  hint: string;
  /** Label size in mm. */
  w: number;
  h: number;
  /** Set for A4 sticker sheets (office printer). Missing = a roll for a label printer. */
  sheet?: LabelSheet;
}

export const LABEL_TEMPLATES: LabelTemplate[] = [
  { id: "50x25", name: "50 × 25 mm roll", hint: "Most common shoe-box label", w: 50, h: 25 },
  { id: "38x25", name: "38 × 25 mm roll", hint: "Small tags and swing tickets", w: 38, h: 25 },
  { id: "75x50", name: "75 × 50 mm roll", hint: "Large shoe-box end panel", w: 75, h: 50 },
  { id: "100x50", name: "100 × 50 mm roll", hint: "Carton and shelf labels", w: 100, h: 50 },
  {
    id: "a4-24",
    name: "A4 sheet · 24 labels",
    hint: "3 × 8 stickers, 64 × 33.8 mm, office printer",
    w: 64,
    h: 33.8,
    sheet: { cols: 3, rows: 8, marginTop: 13.1, marginLeft: 7.2, gapX: 2.5, gapY: 0 },
  },
  {
    id: "a4-40",
    name: "A4 sheet · 40 labels",
    hint: "4 × 10 stickers, 48.5 × 25.4 mm, office printer",
    w: 48.5,
    h: 25.4,
    sheet: { cols: 4, rows: 10, marginTop: 21.5, marginLeft: 8, gapX: 0, gapY: 0 },
  },
];

export const templateById = (id: string) => LABEL_TEMPLATES.find((t) => t.id === id) ?? LABEL_TEMPLATES[0];

/* ------------------------------------------------------------------ */
/* Label content                                                       */
/* ------------------------------------------------------------------ */

export interface LabelItem {
  key: string;
  /** The value encoded in the barcode. */
  code: string;
  name: string;
  brand?: string;
  size?: string;
  price: number;
  /** Printed as MRP when higher than price. */
  mrp?: number;
  copies: number;
}

export interface LabelFields {
  name: boolean;
  brand: boolean;
  size: boolean;
  price: boolean;
  mrp: boolean;
  codeText: boolean;
}

export type PrinterLanguage = "tspl" | "zpl";

export interface PrinterTuning {
  language: PrinterLanguage;
  dpi: 203 | 300;
  /** Gap between labels on the roll, mm (0 for continuous paper). */
  gap: number;
  /** Print darkness 0–15. */
  density: number;
  /** Print speed, inches per second. */
  speed: number;
}

/** Number of bar modules in a Code 128 barcode (narrowest bar = 1 module). */
export const code128Modules = (code: string) => encodeCode128(code).reduce((a, w) => a + w, 0);

/** Printer fonts are plain ASCII: drop quotes, control and non-ASCII characters (₹ becomes "Rs."). */
const printable = (s: string) => s.replace(/₹/g, "Rs.").replace(/["\\^~]/g, "").replace(/[^\x20-\x7E]/g, "").trim();

const rupees = (n: number) => `Rs.${Math.round(n).toLocaleString("en-IN")}`;

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, Math.max(1, max - 1))}.` : s);

/** Text lines above the barcode, shared by the on-screen label and the printer commands. */
export function labelLines(item: LabelItem, fields: LabelFields, money: (n: number) => string) {
  const top = [fields.brand && item.brand ? item.brand.toUpperCase() : "", fields.name ? item.name : ""].filter(Boolean);
  const size = fields.size && item.size ? `Size ${item.size}` : "";
  const mrp = fields.mrp && item.mrp && item.mrp > item.price ? `MRP ${money(item.mrp)}` : "";
  const price = fields.price ? money(item.price) : "";
  return { top, size, mrp, price };
}

/** Printer dots per mm. */
export const dotsPerMm = (dpi: number) => (dpi >= 300 ? 12 : 8);

export type BarQuality = "ok" | "thin" | "too-wide";

/**
 * Bar sizing for a code on a label. The narrowest bar is a whole number of printer dots, so every bar
 * prints at the same width. "thin" = 1-dot bars (most scanners read them, cheap ones may not);
 * "too-wide" = the code doesn't fit the label even at 1 dot.
 */
export function barGeometry(code: string, tpl: LabelTemplate, dpi: 203 | 300) {
  const dpm = dotsPerMm(dpi);
  const modules = code128Modules(code);
  const room = Math.round(tpl.w * dpm) - Math.round(3 * dpm);
  const narrow = Math.max(1, Math.min(3, Math.floor(room / modules)));
  const quality: BarQuality = modules > room ? "too-wide" : narrow === 1 && dpi < 300 ? "thin" : "ok";
  return { dpm, modules, narrow, widthMm: (modules * narrow) / dpm, quality };
}

interface DotLayout {
  W: number;
  H: number;
  texts: { x: number; y: number; text: string }[];
  font: { h: number; w: number; tspl: string };
  bar: { x: number; y: number; h: number; narrow: number };
}

/** Lays one label out in printer dots. */
function layout(item: LabelItem, tpl: LabelTemplate, fields: LabelFields, dpi: 203 | 300): DotLayout {
  const dpm = dotsPerMm(dpi);
  const W = Math.round(tpl.w * dpm);
  const H = Math.round(tpl.h * dpm);
  const pad = Math.round(1.5 * dpm);
  const big = tpl.h >= 45;
  // TSPL built-in fonts are sized in dots, so pick by resolution: "2" = 12×20, "3" = 16×24, "4" = 24×32.
  const font = dpi === 300 ? (big ? { h: 32, w: 24, tspl: "4" } : { h: 24, w: 16, tspl: "3" }) : big ? { h: 24, w: 16, tspl: "3" } : { h: 20, w: 12, tspl: "2" };
  const maxChars = Math.floor((W - 2 * pad) / font.w);
  const lh = font.h + Math.round(dpm / 2);
  const hr = fields.codeText ? font.h + 6 : 0;

  const { size, mrp, price } = labelLines(item, fields, rupees);
  const brand = fields.brand && item.brand ? item.brand.toUpperCase() : "";
  const name = fields.name ? item.name : "";
  const info = [size, mrp, price].filter(Boolean).join("  ");
  // Size and price matter most on a shoe label: when space runs out, drop the brand row, then the name row.
  const fits = (n: number) => H - (pad + n * lh + Math.round(dpm / 2)) - pad - hr >= 7 * dpm;
  let rows = [brand, name, info].filter(Boolean);
  if (!fits(rows.length) && brand) rows = [name, info].filter(Boolean);
  if (!fits(rows.length) && name && info) rows = [info];
  rows = rows.map((r) => clip(printable(r), maxChars));

  const texts = rows.map((text, i) => ({ x: pad, y: pad + i * lh, text }));
  const barY = pad + rows.length * lh + Math.round(dpm / 2);
  const barH = Math.max(Math.round(5 * dpm), H - barY - pad - hr);
  const g = barGeometry(item.code, tpl, dpi);
  const x = Math.max(0, Math.round((W - g.modules * g.narrow) / 2));
  return { W, H, texts, font, bar: { x, y: barY, h: barH, narrow: g.narrow } };
}

/** TSPL / TSPL2: TSC, TVS, Xprinter, Godex (TSPL mode), SNBC, Honeywell PC42 and most budget label printers. */
export function buildTspl(items: LabelItem[], tpl: LabelTemplate, fields: LabelFields, tune: PrinterTuning) {
  const out = [
    `SIZE ${tpl.w} mm,${tpl.h} mm`,
    `GAP ${tune.gap} mm,0 mm`,
    "DIRECTION 1,0",
    "REFERENCE 0,0",
    "OFFSET 0 mm",
    `DENSITY ${tune.density}`,
    `SPEED ${tune.speed}`,
    "SET TEAR ON",
  ];
  for (const item of items) {
    const l = layout(item, tpl, fields, tune.dpi);
    out.push("CLS");
    for (const t of l.texts) out.push(`TEXT ${t.x},${t.y},"${l.font.tspl}",0,1,1,"${t.text}"`);
    const code = printable(item.code);
    out.push(`BARCODE ${l.bar.x},${l.bar.y},"128",${l.bar.h},${fields.codeText ? 2 : 0},0,${l.bar.narrow},${l.bar.narrow},"${code}"`);
    out.push(`PRINT 1,${Math.max(1, item.copies)}`);
  }
  return out.join("\r\n") + "\r\n";
}

/** ZPL II: Zebra (GK/GX/ZD/ZT series) and printers in Zebra-emulation mode. */
export function buildZpl(items: LabelItem[], tpl: LabelTemplate, fields: LabelFields, tune: PrinterTuning) {
  const out: string[] = [`~SD${Math.min(30, tune.density * 2)}`];
  for (const item of items) {
    const l = layout(item, tpl, fields, tune.dpi);
    out.push("^XA", "^CI28", `^PW${l.W}`, `^LL${l.H}`, "^LH0,0", `^PR${tune.speed}`, tune.gap > 0 ? "^MNY" : "^MNN");
    for (const t of l.texts) out.push(`^FO${t.x},${t.y}^A0N,${l.font.h},${Math.round(l.font.h * 0.8)}^FD${t.text}^FS`);
    const code = printable(item.code);
    out.push(`^FO${l.bar.x},${l.bar.y}^BY${l.bar.narrow},2,${l.bar.h}^BCN,${l.bar.h},${fields.codeText ? "Y" : "N"},N,N^FD${code}^FS`);
    out.push(`^PQ${Math.max(1, item.copies)},0,1,Y`, "^XZ");
  }
  return out.join("\n") + "\n";
}

export function buildCommands(items: LabelItem[], tpl: LabelTemplate, fields: LabelFields, tune: PrinterTuning) {
  return tune.language === "zpl" ? buildZpl(items, tpl, fields, tune) : buildTspl(items, tpl, fields, tune);
}

export const TEST_LABEL: LabelItem = { key: "test", code: "TIPTOE-TEST-01", name: "TIPTOE test label", brand: "Printer check", size: "9", price: 1999, mrp: 2499, copies: 1 };
