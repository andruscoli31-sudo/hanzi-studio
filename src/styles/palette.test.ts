// Test: i token di colore chiave corrispondono alla palette neo-tradizionale (docs/design-system.md).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'tokens.css'), 'utf8');
const lightBlock = css.slice(css.indexOf(':root {'), css.indexOf('@media'));
const value = (name: string, block = lightBlock) => {
  const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block);
  return m?.[1]?.toLowerCase();
};

describe('palette rinnovata', () => {
  it.each([
    ['--color-bg', '#f1e9d8'],
    ['--color-surface', '#f8f2e5'],
    ['--color-text', '#171512'],
    ['--color-border', '#d3c4a6'],
    ['--color-accent', '#b8221d'],
    ['--color-danger', '#8f2a10'],
    ['--sec-train', '#b8221d'],
    ['--sec-dict', '#2f4f6b'],
    ['--sec-stats', '#3f6b3a'],
    ['--sec-settings', '#5e594f'],
    ['--comp-recognition', '#2f4f6b'],
    ['--comp-production', '#8a2a4a'],
    ['--comp-pinyin', '#9a4a1c'],
    ['--comp-listening', '#2d5f63'],
    ['--vermilion', '#d52b25'],
    ['--ink', '#171512'],
    ['--paper', '#f1e9d8'],
  ])('%s = %s', (name, hex) => {
    expect(value(name)).toBe(hex);
  });

  it('il rosso dell’azione distruttiva non è il colore dell’accento', () => {
    expect(value('--color-danger')).not.toBe(value('--color-accent'));
  });
});
