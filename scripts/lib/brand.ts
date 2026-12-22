/**
 * Shared brand helpers for the asset scripts: colors, the mark, and
 * text-to-path conversion so SVGs never depend on installed fonts.
 */
import { readFileSync } from 'node:fs';
import { parse, type Font } from 'opentype.js';

export const NAVY = '#0C1022';
export const LIME = '#D6F048';
export const WHITE = '#FFFFFF';

const FONTS = {
  'inter-500': 'node_modules/@fontsource/inter/files/inter-latin-500-normal.woff',
  'inter-700': 'node_modules/@fontsource/inter/files/inter-latin-700-normal.woff',
  'inter-800': 'node_modules/@fontsource/inter/files/inter-latin-800-normal.woff',
  'mono-500': 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff',
  'mono-700': 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff',
} as const;
export type FontName = keyof typeof FONTS;

const cache = new Map<FontName, Font>();
function font(name: FontName): Font {
  let f = cache.get(name);
  if (!f) {
    const buf = readFileSync(FONTS[name]);
    f = parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    cache.set(name, f);
  }
  return f;
}

export interface TextOptions {
  anchor?: 'start' | 'middle' | 'end';
  /** Extra space between letters, in em. Negative tightens. */
  tracking?: number;
}

/** Text as an SVG path. Returns the path data and the advance width. */
export function textPath(
  name: FontName,
  text: string,
  x: number,
  y: number,
  size: number,
  opts: TextOptions = {},
): { d: string; width: number } {
  const f = font(name);
  const tracking = (opts.tracking ?? 0) * size;
  const widths = [...text].map((ch) => f.getAdvanceWidth(ch, size));
  const width = f.getAdvanceWidth(text, size) + tracking * (text.length - 1);
  const start = opts.anchor === 'middle' ? x - width / 2 : opts.anchor === 'end' ? x - width : x;
  if (!tracking) return { d: f.getPath(text, start, y, size).toPathData(2), width };
  // Lay out glyph by glyph to apply tracking.
  let cx = start;
  const parts: string[] = [];
  [...text].forEach((ch, i) => {
    parts.push(f.getPath(ch, cx, y, size).toPathData(2));
    cx += (widths[i] ?? 0) + tracking;
  });
  return { d: parts.join(' '), width };
}

/** Brace and pulse geometry on a 512 grid. */
export const BRACES =
  'M178 116C136 116 126 138 126 176V214C126 240 113 256 86 256C113 256 126 272 126 298V336C126 374 136 396 178 396M334 116C376 116 386 138 386 176V214C386 240 399 256 426 256C399 256 386 272 386 298V336C386 374 376 396 334 396';
export const PULSE = 'M172 262H206L228 220L256 318L282 166L306 292L322 262H340';

/** The square mark: lime {wk} braces around a pulse line on navy. */
export function markSvg(x: number, y: number, size: number, idPrefix = 'm'): string {
  const k = size / 512;
  return `<g transform="translate(${x} ${y}) scale(${k})">
  <defs>
    <linearGradient id="${idPrefix}-tile" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#18204A"/>
      <stop offset="1" stop-color="${NAVY}"/>
    </linearGradient>
    <filter id="${idPrefix}-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#${idPrefix}-tile)"/>
  <rect x="6" y="6" width="500" height="500" rx="110" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="4"/>
  <path d="${BRACES}" fill="none" stroke="${LIME}" stroke-opacity="0.45" stroke-width="38" stroke-linecap="round" stroke-linejoin="round" filter="url(#${idPrefix}-glow)"/>
  <path d="${BRACES}" fill="none" stroke="${LIME}" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${PULSE}" fill="none" stroke="${WHITE}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
</g>`;
}
