import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * WCAG AA contrast for every text colour in main.css, measured on the lightest
 * background it can sit on: translucent layers are composited over the navy page
 * the way the browser does. Normal text needs 4.5:1, large text (the 44px numbers) 3:1.
 */
const css = readFileSync(path.resolve('src/renderer/styles/main.css'), 'utf8');

type RGB = [number, number, number];

function cssVar(name: string): RGB {
  const m = css.match(new RegExp(`--${name}:\\s*#([0-9a-fA-F]{6})`));
  if (!m) throw new Error(`--${name} not found in main.css`);
  return hex(m[1]!);
}

function hex(h: string): RGB {
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

/** Paint `fg` at opacity `a` over `bg`. */
function over(fg: RGB, a: number, bg: RGB): RGB {
  return fg.map((c, i) => c * a + bg[i]! * (1 - a)) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function ratio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE: RGB = [255, 255, 255];
const navy = cssVar('navy');
const lime = cssVar('lime');
const amber = cssVar('amber');
const sky = cssVar('sky');
const coral = cssVar('coral');
const text = cssVar('text');
const muted = cssVar('muted');
const faint = cssVar('faint');

// Backgrounds, lightest case first: the body's lime glow, then a card, then glass on the card.
const page = over(lime, 0.07, navy);
const card = over(WHITE, 0.065, page);
const alert = over(hex('1a2046'), 0.96, page);
const dialog = hex('171d40');
const bg = {
  page,
  header: over(navy, 0.7, page),
  card,
  'card + glass': over(WHITE, 0.045, card),
  'card + glass-strong': over(WHITE, 0.08, card),
  'card + button hover': over(WHITE, 0.12, card),
  'card + lime-soft': over(lime, 0.14, card),
  'card + amber tint': over(amber, 0.16, card),
  'card + sky tip': over(sky, 0.08, card),
  'card + coral error': over(coral, 0.1, card),
  alert,
  'alert + glass': over(WHITE, 0.045, alert),
  dialog,
  'dialog + glass': over(WHITE, 0.045, dialog),
  'private self-view tag': over(WHITE, 0.06, over(lime, 0.06, hex('0b0e1a'))),
};

// Body text can sit on any background. Muted and faint text only ever sit on the
// neutral ones: never on a hovered button, a lime-tinted row or an amber tint.
const TINTED = new Set<keyof typeof bg>(['card + button hover', 'card + lime-soft', 'card + amber tint', 'card + sky tip', 'card + coral error']);
const NORMAL: [string, RGB, keyof typeof bg][] = [];
for (const b of Object.keys(bg) as (keyof typeof bg)[]) {
  NORMAL.push(['text', text, b]);
  if (!TINTED.has(b)) NORMAL.push(['muted', muted, b], ['faint', faint, b]);
}
NORMAL.push(
  ['lime', lime, 'card'],
  ['lime', lime, 'card + lime-soft'],
  ['lime', lime, 'alert'],
  ['amber', amber, 'card'],
  ['amber', amber, 'card + amber tint'],
  ['stop button', hex('ffd2c4'), 'card + button hover'],
  ['white', WHITE, 'card'],
);

describe('WCAG AA contrast in main.css', () => {
  it.each(NORMAL.map(([n, fg, w]) => ({ n, fg, w })))('$n text on $w', ({ fg, w: where }) => {
    expect(ratio(fg, bg[where])).toBeGreaterThanOrEqual(4.5);
  });

  it('dark text on lime and amber buttons and badges', () => {
    expect(ratio(navy, lime)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(navy, hex('e2f76b'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(hex('1b1400'), amber)).toBeGreaterThanOrEqual(4.5);
  });

  it('dimmed large numbers (stale 50%, off 55%) still pass the 3:1 large-text bar', () => {
    for (const fg of [WHITE, lime]) {
      expect(ratio(over(fg, 0.5, card), card)).toBeGreaterThanOrEqual(3);
      expect(ratio(over(fg, 0.55, card), card)).toBeGreaterThanOrEqual(3);
    }
  });

  it('a metric that is off dims only its number and trend line, never its label or note', () => {
    const rule = css.match(/([^{}]*)\{\s*opacity:\s*0\.55;\s*\}/);
    expect(rule?.[1]).toMatch(/\.metric\.off \.num/);
    expect(css).not.toMatch(/\.metric\.off\s*\{\s*opacity/);
  });
});
