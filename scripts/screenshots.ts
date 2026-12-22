/**
 * Captures README screenshots at 1280x800 with Playwright for Electron.
 * Uses --simulate demo scenes only: no camera, no SDK session, no credits.
 *
 *   npm run screenshots            # all scenes into docs/screenshots/simulated
 *   npm run screenshots -- call    # one scene
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { _electron as electron } from 'playwright';
import electronPath from 'electron';

const ALL = ['consent', 'calibration', 'call', 'alert', 'summary'] as const;
// Simulated scenes go to their own folder, so they never replace the real captures in docs/screenshots.
const OUT = path.resolve('docs', 'screenshots', 'simulated');

async function capture(scene: string): Promise<void> {
  const app = await electron.launch({
    executablePath: electronPath as unknown as string,
    args: ['.', `--demo=${scene}`],
    env: { ...process.env, SMARTSPECTRA_API_KEY: '' },
  });
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
    // Let the count-up, sparkline draw-in and alert slide-in finish.
    await page.waitForTimeout(scene === 'alert' ? 3200 : 2200);
    const file = path.join(OUT, `${scene}.png`);
    await page.screenshot({ path: file });
    console.info(`saved ${path.relative(process.cwd(), file)}`);
  } finally {
    await app.close();
  }
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const wanted = process.argv.slice(2).filter((a) => (ALL as readonly string[]).includes(a));
  for (const scene of wanted.length ? wanted : ALL) await capture(scene);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
