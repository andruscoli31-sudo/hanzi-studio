// Test: la versione letta dall'app coincide con quella di package.json.
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { getAppInfo } from './appInfo';

describe('getAppInfo', () => {
  it('legge la versione da package.json', () => {
    const info = getAppInfo();
    expect(info.version).toBe(pkg.version);
    expect(info.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('fornisce data di build e commit', () => {
    const info = getAppInfo();
    expect(Number.isNaN(Date.parse(info.buildDate))).toBe(false);
    expect(info.commit.length).toBeGreaterThan(0);
  });
});
