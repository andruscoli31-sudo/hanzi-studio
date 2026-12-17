// Test: i token di colore e di sezione corrispondono alla vecchia app Hanzi SRS (2026.12.16.5, index.html).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'tokens.css'), 'utf8');
const lightBlock = css.slice(css.indexOf(':root {'), css.indexOf('@media'));
const value = (name: string, block = lightBlock) => {
  const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block);
  return m?.[1]?.toLowerCase();
};

describe('palette della vecchia app', () => {
  it.each([
    ['--color-bg', '#f5f4f1'],
    ['--color-surface', '#ffffff'],
    ['--color-text', '#1b1a19'],
    ['--color-border', '#dedbd4'],
    ['--color-accent', '#b4332b'],
    ['--sec-dict', '#2b5b84'],
    ['--sec-stats', '#2e7d4f'],
    ['--sec-settings', '#5a626a'],
    ['--comp-recognition', '#1d5fbf'],
    ['--comp-production', '#7b2fbe'],
    ['--comp-pinyin', '#b34700'],
    ['--comp-listening', '#0d7470'],
  ])('%s = %s', (name, hex) => {
    expect(value(name)).toBe(hex);
  });
});
