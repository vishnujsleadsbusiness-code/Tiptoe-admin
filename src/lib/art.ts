/**
 * Procedural SVG artwork for demo data.
 * Images are stored as short tokens (e.g. "art:shoe:3:high:0") and resolved at render time,
 * which keeps LocalStorage small while still looking premium and working fully offline.
 */

export interface ShoePalette {
  bg1: string;
  bg2: string;
  upper: string;
  upper2: string;
  accent: string;
  sole: string;
}

export const SHOE_PALETTES: ShoePalette[] = [
  { bg1: "#1b2410", bg2: "#0c0f08", upper: "#c6ff00", upper2: "#9ccc00", accent: "#0b0d10", sole: "#f4f4f5" },
  { bg1: "#101c2e", bg2: "#070b12", upper: "#e5e7eb", upper2: "#c7cbd3", accent: "#2563eb", sole: "#ffffff" },
  { bg1: "#2a1210", bg2: "#100706", upper: "#ef4444", upper2: "#b91c1c", accent: "#fafafa", sole: "#f5f5f4" },
  { bg1: "#1c1430", bg2: "#0b0814", upper: "#8b5cf6", upper2: "#6d28d9", accent: "#c6ff00", sole: "#f4f4f5" },
  { bg1: "#0f2420", bg2: "#060f0d", upper: "#14b8a6", upper2: "#0f766e", accent: "#fef08a", sole: "#ecfeff" },
  { bg1: "#2b2111", bg2: "#110d06", upper: "#f59e0b", upper2: "#b45309", accent: "#111827", sole: "#fafaf9" },
  { bg1: "#16181d", bg2: "#08090b", upper: "#27272a", upper2: "#18181b", accent: "#c6ff00", sole: "#e4e4e7" },
  { bg1: "#2a1022", bg2: "#10060d", upper: "#ec4899", upper2: "#be185d", accent: "#ffffff", sole: "#fdf2f8" },
  { bg1: "#24180f", bg2: "#0e0906", upper: "#7c4a26", upper2: "#5a3418", accent: "#d6b48a", sole: "#1c1917" },
  { bg1: "#0f1a2a", bg2: "#060a11", upper: "#1e3a8a", upper2: "#172554", accent: "#f97316", sole: "#f1f5f9" },
  { bg1: "#1d2112", bg2: "#0b0d07", upper: "#f5f5f4", upper2: "#d6d3d1", accent: "#16a34a", sole: "#a8a29e" },
  { bg1: "#22101a", bg2: "#0d060a", upper: "#111111", upper2: "#000000", accent: "#ef4444", sole: "#f4f4f5" },
];

export type ShoeVariant = "low" | "high" | "runner" | "formal" | "kids";

const cache = new Map<string, string>();

function toDataUri(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function shoeShape(v: ShoeVariant, p: ShoePalette) {
  const laces = (pts: [number, number][]) =>
    pts
      .map(
        ([x, y]) =>
          `<line x1="${x - 7}" y1="${y - 6}" x2="${x + 7}" y2="${y + 6}" stroke="${p.sole}" stroke-width="4" stroke-linecap="round" opacity="0.9"/>`,
      )
      .join("");

  switch (v) {
    case "high":
      return `
        <path d="M60 196 L358 196 C362 212 356 228 334 230 L76 230 C58 230 52 214 60 196 Z" fill="${p.sole}"/>
        <path d="M58 212 L360 212" stroke="${p.accent}" stroke-width="3" opacity="0.5"/>
        <path d="M70 198 C62 160 68 112 88 84 C118 74 158 70 190 74 C198 100 214 124 240 140 C270 152 300 154 320 160 C344 168 354 182 354 198 Z" fill="url(#up)"/>
        <path d="M70 198 C62 160 68 112 88 84 L104 84 C92 116 92 160 100 198 Z" fill="${p.upper2}"/>
        <path d="M84 132 C130 124 180 120 214 126 L220 142 C180 136 130 140 86 150 Z" fill="${p.accent}" opacity="0.95"/>
        <path d="M300 156 C330 162 350 178 354 198 L312 198 C314 182 308 168 300 156 Z" fill="#ffffff" opacity="0.14"/>
        ${laces([[196, 96], [208, 112], [222, 126], [238, 138]])}
        <circle cx="96" cy="100" r="5" fill="${p.accent}"/>`;
    case "runner":
      return `
        <path d="M52 186 C120 190 260 188 360 180 C368 200 362 222 336 228 C250 236 140 236 76 232 C52 230 44 206 52 186 Z" fill="${p.sole}"/>
        <path d="M60 206 C140 210 260 208 356 200" stroke="${p.accent}" stroke-width="5" fill="none" stroke-linecap="round"/>
        <path d="M62 190 C58 168 66 152 86 146 L136 136 C152 118 172 102 196 98 C208 96 218 98 224 104 C236 130 266 144 306 150 C338 156 356 168 360 182 C260 192 150 194 62 190 Z" fill="url(#up)"/>
        <path d="M110 176 C160 160 230 146 300 156" stroke="${p.accent}" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M118 186 C170 172 236 162 296 168" stroke="${p.accent}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6"/>
        <path d="M62 190 C58 168 66 152 86 146 L94 188 Z" fill="${p.upper2}"/>
        ${laces([[196, 110], [212, 122], [228, 133], [246, 142]])}`;
    case "formal":
      return `
        <path d="M58 204 L352 204 C356 212 352 218 340 218 L72 218 C60 218 54 212 58 204 Z" fill="${p.sole}"/>
        <rect x="64" y="204" width="54" height="22" rx="4" fill="${p.sole}"/>
        <path d="M60 204 C56 184 66 170 90 166 L150 158 C170 152 186 142 204 142 L242 150 C284 156 330 166 350 186 C356 194 356 202 350 204 Z" fill="url(#up)"/>
        <path d="M150 158 C170 168 200 170 242 150" stroke="${p.upper2}" stroke-width="3" fill="none"/>
        <path d="M276 160 C300 170 314 186 316 204" stroke="${p.upper2}" stroke-width="3" fill="none"/>
        <path d="M300 168 C324 172 344 182 350 196" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.18"/>
        ${laces([[200, 150], [214, 154], [228, 158]])}`;
    case "kids":
      return `
        <path d="M80 194 L330 194 C336 210 330 226 310 228 L98 228 C80 228 74 212 80 194 Z" fill="${p.sole}"/>
        <path d="M88 196 C82 170 90 150 112 146 L150 138 C166 118 184 108 204 106 C216 106 224 110 228 116 C238 140 260 150 288 156 C318 162 330 178 330 196 Z" fill="url(#up)"/>
        <rect x="150" y="146" width="96" height="16" rx="8" fill="${p.accent}" opacity="0.95"/>
        <rect x="140" y="168" width="110" height="16" rx="8" fill="${p.accent}" opacity="0.8"/>
        <circle cx="120" cy="172" r="12" fill="${p.accent}" opacity="0.9"/>
        <path d="M280 158 C312 164 328 178 330 196 L296 196 C298 182 292 168 280 158 Z" fill="#ffffff" opacity="0.15"/>`;
    case "low":
    default:
      return `
        <path d="M54 194 L358 194 C362 210 356 226 334 228 L74 228 C58 228 50 214 54 194 Z" fill="${p.sole}"/>
        <path d="M56 210 L358 210" stroke="${p.upper2}" stroke-width="3" opacity="0.35"/>
        <path d="M64 196 C60 172 66 156 86 150 L140 140 C156 122 176 104 198 100 C210 98 220 100 226 106 C236 130 262 146 300 154 C334 161 352 178 354 198 Z" fill="url(#up)"/>
        <path d="M64 196 C60 172 66 156 86 150 L92 194 Z" fill="${p.upper2}"/>
        <path d="M100 184 C150 178 220 160 292 166 L300 178 C230 174 162 190 104 196 Z" fill="${p.accent}"/>
        <path d="M300 154 C334 161 352 178 354 198 L312 198 C314 180 308 166 300 154 Z" fill="#ffffff" opacity="0.14"/>
        ${laces([[198, 112], [212, 124], [228, 136], [246, 146]])}`;
  }
}

export function shoeArt(paletteIndex: number, variant: ShoeVariant = "low", view = 0) {
  const key = `shoe:${paletteIndex}:${variant}:${view}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const p = SHOE_PALETTES[Math.abs(paletteIndex) % SHOE_PALETTES.length];
  const flip = view === 1;
  const tilt = view === 2 ? "rotate(-10 200 170)" : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
  <defs>
    <radialGradient id="bg" cx="${flip ? "30%" : "70%"}" cy="25%" r="90%">
      <stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/>
    </radialGradient>
    <linearGradient id="up" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.upper}"/><stop offset="1" stop-color="${p.upper2}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#bg)"/>
  <circle cx="${flip ? 90 : 310}" cy="60" r="${110 + view * 12}" fill="${p.upper}" opacity="0.07"/>
  <ellipse cx="205" cy="240" rx="150" ry="9" fill="#000" opacity="0.45"/>
  <g transform="${flip ? "translate(410 0) scale(-1 1)" : ""} ${tilt}">${shoeShape(variant, p)}</g>
</svg>`;
  const uri = toDataUri(svg);
  cache.set(key, uri);
  return uri;
}

const LOGO_COLORS = ["#c6ff00", "#60a5fa", "#f472b6", "#fb923c", "#34d399", "#a78bfa", "#facc15", "#f87171"];

export function logoArt(text: string, colorIndex = 0) {
  const key = `logo:${text}:${colorIndex}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const color = LOGO_COLORS[Math.abs(colorIndex) % LOGO_COLORS.length];
  const letters = text
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e2330"/><stop offset="1" stop-color="#0d1017"/></linearGradient></defs>
  <rect width="120" height="120" rx="28" fill="url(#g)"/>
  <rect x="1" y="1" width="118" height="118" rx="27" fill="none" stroke="${color}" stroke-opacity="0.35"/>
  <path d="M22 84 C46 70 74 66 98 72" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.9"/>
  <text x="60" y="64" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="38" fill="#ffffff" letter-spacing="-1">${letters}</text>
</svg>`;
  const uri = toDataUri(svg);
  cache.set(key, uri);
  return uri;
}

export function bannerArt(paletteIndex: number, variant: ShoeVariant = "runner", mobile = false) {
  const key = `banner:${paletteIndex}:${variant}:${mobile}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const p = SHOE_PALETTES[Math.abs(paletteIndex) % SHOE_PALETTES.length];
  const w = mobile ? 600 : 1600;
  const h = mobile ? 800 : 600;
  const shoeScale = mobile ? 1.35 : 1.9;
  const tx = mobile ? 30 : 760;
  const ty = mobile ? 360 : 60;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>
    <linearGradient id="up" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.upper}"/><stop offset="1" stop-color="${p.upper2}"/></linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <circle cx="${mobile ? w / 2 : w * 0.72}" cy="${mobile ? h * 0.62 : h * 0.5}" r="${mobile ? 240 : 320}" fill="${p.upper}" opacity="0.1"/>
  <circle cx="${mobile ? w / 2 : w * 0.72}" cy="${mobile ? h * 0.62 : h * 0.5}" r="${mobile ? 170 : 220}" fill="${p.upper}" opacity="0.08"/>
  <g opacity="0.06" stroke="#fff">${Array.from({ length: 12 }, (_, i) => `<line x1="${i * (w / 12)}" y1="0" x2="${i * (w / 12) - 200}" y2="${h}"/>`).join("")}</g>
  <g transform="translate(${tx} ${ty}) scale(${shoeScale}) rotate(-8 200 170)">${shoeShape(variant, p)}</g>
</svg>`;
  const uri = toDataUri(svg);
  cache.set(key, uri);
  return uri;
}

/* ---------------- Real product photography ----------------
 * Art tokens now resolve to real photos bundled in /public/images (works offline).
 * Tokens stay the stored format, so data already saved in LocalStorage upgrades automatically.
 * Photos: Unsplash (unsplash.com/license), cropped and re-encoded.
 */
const PHOTO_POOLS: Record<ShoeVariant, number> = { runner: 8, low: 8, high: 8, formal: 7, kids: 4 };
const BANNER_POOLS: Record<ShoeVariant, number> = { runner: 3, high: 2, formal: 1, kids: 1, low: 1 };

const asVariant = (v?: string): ShoeVariant => (v && v in PHOTO_POOLS ? (v as ShoeVariant) : "low");

/** Real photo for a shoe token. `seed` picks the photo; `view` steps through the pool for gallery shots. */
export function shoePhoto(seed: number, variant: ShoeVariant = "low", view = 0) {
  const n = PHOTO_POOLS[variant];
  const idx = (((Math.abs(seed) + view * 3) % n) + n) % n;
  return `/images/shoes/${variant}-${idx + 1}.jpg`;
}

export function bannerPhoto(seed: number, variant: ShoeVariant = "runner") {
  const n = BANNER_POOLS[variant];
  return `/images/banners/${variant}-${(Math.abs(seed) % n) + 1}.jpg`;
}

/** Hero photo used on the sign-in screen and dashboard welcome banner. */
export const LOGIN_PHOTO = "/images/tiptoe-login.jpg";

/** Resolve stored image references (art tokens, data URLs, remote URLs). */
export function resolveImage(src?: string | null): string {
  if (!src) return "";
  if (!src.startsWith("art:")) return src;
  const [, kind, ...rest] = src.split(":");
  switch (kind) {
    case "shoe": {
      // art:shoe:<palette>:<variant>:<view>[:<seed>]
      const seed = rest[3] !== undefined ? Number(rest[3]) || 0 : Number(rest[0]) || 0;
      return shoePhoto(seed, asVariant(rest[1]), Number(rest[2]) || 0);
    }
    case "logo":
      return logoArt(decodeURIComponent(rest[0] || "TT"), Number(rest[1]) || 0);
    case "banner":
      return bannerPhoto(Number(rest[0]) || 0, rest[1] && rest[1] in BANNER_POOLS ? (rest[1] as ShoeVariant) : "runner");
    default:
      return "";
  }
}

export const shoeToken = (palette: number, variant: ShoeVariant, view = 0, seed?: number) =>
  `art:shoe:${palette}:${variant}:${view}${seed !== undefined ? `:${seed}` : ""}`;
export const logoToken = (name: string, color: number) => `art:logo:${encodeURIComponent(name)}:${color}`;
export const bannerToken = (palette: number, variant: ShoeVariant, mobile = false) =>
  `art:banner:${palette}:${variant}${mobile ? ":m" : ""}`;
