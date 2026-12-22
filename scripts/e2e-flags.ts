/**
 * End-to-end check of the red-flag checklist, in simulate mode only
 * (no camera, no SDK session, no credits). CI doesn't launch Electron, so run it locally:
 *
 *   npm run test:e2e
 *
 * Ticks two flags with the mouse, presses Space and Enter (as if typing during
 * the call), then ends the call and checks the alert rule and the summary
 * both still show the two flags.
 */
import { _electron as electron } from 'playwright';
import electronPath from 'electron';

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(`FAIL: ${what}`);
  console.info(`ok   ${what}`);
}

async function main(): Promise<void> {
  const app = await electron.launch({
    executablePath: electronPath as unknown as string,
    args: ['.', '--simulate'],
    env: { ...process.env, SMARTSPECTRA_API_KEY: '' },
  });
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Start camera' }).click();
    await page.waitForSelector('.result .values', { timeout: 90_000 });
    await page.getByRole('button', { name: /Start call mode/ }).click();
    await page.waitForSelector('.flags', { timeout: 10_000 });

    // Log every flag change, the way a field test would.
    await page.exposeFunction('logFlag', (id: string, on: boolean) => console.info(`flag ${id} ${on ? 'on' : 'off'}`));
    await page.evaluate(() => {
      for (const box of document.querySelectorAll<HTMLInputElement>('.flags input')) {
        box.addEventListener('change', () => (window as unknown as { logFlag(id: string, on: boolean): void }).logFlag(box.value, box.checked));
      }
    });

    await page.getByLabel(/They're rushing me/).click();
    await page.getByLabel(/They asked for a code/).click();
    // One stray Space and one Enter: an odd number of Spaces, so a focused box would end up unticked.
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);

    const ticked = await page.locator('.flags input:checked').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    check(ticked.join(',') === 'rushing,code', `both flags still ticked after Space/Enter (${ticked.join(',')})`);
    const rule = await page.locator('.status-line .faint').first().innerText();
    check(rule.includes('+10 bpm'), `alert rule uses the two flags (${rule})`);

    await page.getByRole('button', { name: 'End call' }).click();
    await page.waitForSelector('.summary', { timeout: 10_000 });
    const summary = await page.locator('.summary').innerText();
    console.info(`summary flags: ${summary.includes("They're rushing me")}, ${summary.includes('They asked for a code')}`);
    check(summary.includes("They're rushing me") && summary.includes('They asked for a code'), 'summary lists both flags');
    check(!summary.includes('No red flags ticked'), 'summary does not say none were ticked');
    console.info('e2e flags: passed');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
