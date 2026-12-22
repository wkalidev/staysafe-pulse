/**
 * Generates the README banner and GitHub social preview (1280x640),
 * plus the animated hero placeholder used until the demo video exists.
 *
 *   npm run banner
 */
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { LIME, NAVY, WHITE, markSvg, textPath } from './lib/brand';

const W = 1280;
const H = 640;

/** Flat line with one heartbeat spike centered on `cx`. */
const pulseLine = (w: number, y: number, cx: number) =>
  `M0 ${y} H${cx - 150} L${cx - 120} ${y} L${cx - 100} ${y - 34} L${cx - 72} ${y + 52} L${cx - 38} ${y - 118} L${cx - 8} ${y + 26} L${cx + 10} ${y} H${cx + 120} L${cx + 136} ${y - 16} L${cx + 152} ${y + 12} L${cx + 164} ${y} H${w}`;

function background(w: number, h: number): string {
  return `<defs>
  <radialGradient id="g1" cx="0.08" cy="0" r="0.7"><stop offset="0" stop-color="${LIME}" stop-opacity="0.13"/><stop offset="1" stop-color="${LIME}" stop-opacity="0"/></radialGradient>
  <radialGradient id="g2" cx="1" cy="1" r="0.75"><stop offset="0" stop-color="#7A6EFF" stop-opacity="0.2"/><stop offset="1" stop-color="#7A6EFF" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="${WHITE}" fill-opacity="0.07"/></pattern>
  <linearGradient id="line" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="${LIME}" stop-opacity="0"/>
    <stop offset="0.18" stop-color="${LIME}" stop-opacity="0.9"/>
    <stop offset="0.85" stop-color="${LIME}" stop-opacity="1"/>
    <stop offset="1" stop-color="${LIME}" stop-opacity="0.15"/>
  </linearGradient>
  <filter id="blur" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>
<rect width="${w}" height="${h}" fill="${NAVY}"/>
<rect width="${w}" height="${h}" fill="url(#dots)"/>
<rect width="${w}" height="${h}" fill="url(#g1)"/>
<rect width="${w}" height="${h}" fill="url(#g2)"/>`;
}

function bannerSvg(): string {
  const sig = textPath('mono-700', '{wk}', 160, 104, 26);
  const kicker = textPath('mono-500', 'PRESAGE SMARTSPECTRA  ·  DEV CHALLENGE', 72, 196, 17, { tracking: 0.12 });
  const title = textPath('inter-800', 'Stay Safe Pulse', 68, 300, 104, { tracking: -0.03 });
  const tagline = textPath('inter-500', 'Hang up before the pressure wins.', 72, 548, 38, { tracking: -0.01 });

  // Live-reading card on the right.
  const cx = 930;
  const num = textPath('mono-700', '98', cx + 30, 222, 82);
  const unit = textPath('inter-700', 'bpm', cx + 30 + num.width + 12, 222, 24);
  const label = textPath('inter-700', 'Pulse', cx + 30, 132, 20);
  const pill = textPath('inter-700', '+24 vs your calm baseline', cx + 46, 274, 17);

  let chipX = 72;
  const chipSvg = ['Electron', 'TypeScript', 'Privacy first']
    .map((c) => {
      const t = textPath('mono-500', c, chipX + 16, 608, 16);
      const w = t.width + 32;
      const out = `<rect x="${chipX}" y="583" width="${w.toFixed(1)}" height="36" rx="18" fill="${WHITE}" fill-opacity="0.05" stroke="${WHITE}" stroke-opacity="0.14"/><path d="${t.d}" fill="#C9D0E4"/>`;
      chipX += w + 12;
      return out;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${background(W, H)}
${markSvg(72, 56, 72, 'banner')}
<path d="${sig.d}" fill="${LIME}"/>
<path d="${kicker.d}" fill="${LIME}" fill-opacity="0.85"/>
<path d="${title.d}" fill="${WHITE}"/>
<rect x="${cx}" y="96" width="290" height="206" rx="20" fill="${WHITE}" fill-opacity="0.06" stroke="${WHITE}" stroke-opacity="0.12"/>
<path d="${label.d}" fill="#AAB3CC"/>
<path d="${num.d}" fill="${LIME}" filter="url(#blur)" opacity="0.55"/>
<path d="${num.d}" fill="${LIME}"/>
<path d="${unit.d}" fill="#AAB3CC"/>
<rect x="${cx + 30}" y="250" width="${(pill.width + 32).toFixed(1)}" height="34" rx="17" fill="#FFC857" fill-opacity="0.14" stroke="#FFC857" stroke-opacity="0.4"/>
<path d="${pill.d}" fill="#FFC857"/>
<path d="${pulseLine(W, 452, 760)}" fill="none" stroke="${LIME}" stroke-width="10" stroke-opacity="0.5" filter="url(#blur)" stroke-linejoin="round"/>
<path d="${pulseLine(W, 452, 760)}" fill="none" stroke="url(#line)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${tagline.d}" fill="#DDE2F0"/>
${chipSvg}
</svg>`;
}

/** Animated placeholder: the pulse line draws in, with a "demo coming soon" note. */
async function demoPlaceholder(): Promise<Buffer> {
  const w = 960;
  const h = 480;
  const head = textPath('inter-800', 'Demo video coming soon', w / 2, 170, 46, { anchor: 'middle', tracking: -0.02 });
  const sub = textPath('mono-500', 'consent  ·  calibration  ·  call mode  ·  alert', w / 2, 214, 17, {
    anchor: 'middle',
  });
  const total = 36;
  const frames: Buffer[] = [];
  for (let i = 0; i < total; i++) {
    const p = Math.min(1, i / (total * 0.7));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${background(w, h)}
${markSvg(w / 2 - 36, 38, 72, `d${i}`)}
<path d="${head.d}" fill="${WHITE}"/>
<path d="${sub.d}" fill="${LIME}" fill-opacity="0.85"/>
<path d="${pulseLine(w, 330, 560)}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${(1 - p).toFixed(3)}" fill="none" stroke="${LIME}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
    frames.push(await sharp(Buffer.from(svg)).png().toBuffer());
  }
  return sharp(frames, { join: { animated: true } })
    .gif({ delay: frames.map((_, i) => (i === total - 1 ? 1800 : 50)), loop: 0, colours: 64 })
    .toBuffer();
}

async function main(): Promise<void> {
  await mkdir('docs', { recursive: true });
  await writeFile('docs/banner.png', await sharp(Buffer.from(bannerSvg())).png({ compressionLevel: 9 }).toBuffer());
  await writeFile('docs/demo.gif', await demoPlaceholder());
  console.info('wrote docs/banner.png and docs/demo.gif');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
