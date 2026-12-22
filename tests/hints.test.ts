import { describe, expect, it } from 'vitest';
import { ValidationCode, hintFor, isOk } from '../src/core/hints';
import { AppErrorCode, ErrorCode, errorMessage } from '../src/core/errors';

describe('validation hints', () => {
  it('has a friendly tip for every SDK validation code', () => {
    for (const code of Object.values(ValidationCode)) {
      const hint = hintFor(code);
      expect(hint.text.length).toBeGreaterThan(5);
      expect(hint.text).not.toMatch(/^k[A-Z]/);
    }
  });

  it('marks only kOk as ok', () => {
    expect(isOk(ValidationCode.kOk)).toBe(true);
    expect(hintFor(ValidationCode.kOk).tone).toBe('ok');
    expect(isOk(ValidationCode.kTooDark)).toBe(false);
    expect(hintFor(ValidationCode.kTooDark).text).toMatch(/light/i);
  });

  it('falls back for unknown codes', () => {
    expect(hintFor(999).tone).toBe('info');
  });
});

describe('error messages', () => {
  it('explains every SDK error code in plain words', () => {
    for (const code of Object.values(ErrorCode)) {
      if (code === ErrorCode.kOk) continue;
      expect(errorMessage(code)).not.toMatch(/^Something went wrong/);
    }
  });

  it('points to the setup steps when the key is missing', () => {
    expect(errorMessage(AppErrorCode.missingApiKey)).toMatch(/\.env/);
  });

  it('uses the fallback for unknown codes', () => {
    expect(errorMessage(4242, 'raw')).toBe('raw');
  });
});
