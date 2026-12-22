import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Challenge wording rules: never sound like a diagnosis. These words must not
 * appear in anything the user can read (renderer, core copy, preload).
 */
const BANNED = [/\bstress/i, /\banxi/i, /\bpanic/i, /heart (problem|condition|disease)/i, /arrhythm/i, /hypertens/i, /\bdisorder/i];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|html|css)$/.test(p) ? [p] : [];
  });
}

describe('wording rules', () => {
  const sources = [...files('src/renderer'), ...files('src/core'), ...files('src/preload')];

  it.each(sources)('%s uses no diagnosis-sounding words', (file) => {
    const text = readFileSync(file, 'utf8');
    for (const word of BANNED) expect(text, `${file} matches ${word}`).not.toMatch(word);
  });

  it('keeps the medical disclaimer in the footer', () => {
    expect(readFileSync('src/renderer/app.ts', 'utf8')).toContain('Camera-based estimates for awareness only.');
  });
});
