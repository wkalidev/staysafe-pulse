/**
 * Generates the logo and icon set:
 *   assets/icon.svg, assets/icon.png (512)
 *   assets/logo.svg, assets/logo-dark.svg, assets/logo-light.svg
 *   build/icon.png (512), build/icon.ico (16–256)
 *
 *   npm run brand
 */
import { mkdir, writeFile } from 'node:fs/promises';
import pngToIco from 'png-to-ico';
import sharp from 'sharp';
import { LIME, NAVY, WHITE, markSvg, textPath } from './lib/brand';

function iconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
${markSvg(0, 0, 512, 'icon')}
</svg>
`;
}

function logoSvg(theme: 'dark' | 'light'): string {
  const text = theme === 'dark' ? WHITE : NAVY;
  const sig = theme === 'dark' ? LIME : '#4A5372';
  const word = textPath('inter-800', 'Stay Safe Pulse', 176, 100, 66, { tracking: -0.025 });
  const tag = textPath('mono-500', '{wk} · hang up before the pressure wins', 178, 142, 19);
  const width = Math.ceil(Math.max(176 + word.width, 178 + tag.width) + 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="160" viewBox="0 0 ${width} 160" role="img" aria-label="Stay Safe Pulse">
${markSvg(8, 12, 136, `logo-${theme}`)}
<path d="${word.d}" fill="${text}"/>
<path d="${tag.d}" fill="${sig}"/>
</svg>
`;
}

async function main(): Promise<void> {
  await mkdir('assets', { recursive: true });
  await mkdir('build', { recursive: true });

  const icon = iconSvg();
  await writeFile('assets/icon.svg', icon);
  const png512 = await sharp(Buffer.from(icon)).resize(512, 512).png().toBuffer();
  await writeFile('assets/icon.png', png512);
  await writeFile('build/icon.png', png512);

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = await Promise.all(
    sizes.map((s) => sharp(Buffer.from(icon), { density: 72 * (s / 512) * 4 }).resize(s, s).png().toBuffer()),
  );
  await writeFile('build/icon.ico', await pngToIco(pngs));

  await writeFile('assets/logo-dark.svg', logoSvg('dark'));
  await writeFile('assets/logo-light.svg', logoSvg('light'));
  await writeFile('assets/logo.svg', logoSvg('light'));
  console.info('brand assets written to assets/ and build/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
