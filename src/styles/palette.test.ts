// Test: i token di colore chiave corrispondono alla palette «Aurora» (docs/design-system.md).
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
    ['--color-bg', '#f3f1ff'],
    ['--color-surface', '#ffffff'],
    ['--color-text', '#15133a'],
    ['--color-border', '#d8d3f3'],
    ['--color-accent', '#5a3ce0'],
    ['--color-danger', '#c62839'],
    ['--sec-train', '#5a3ce0'],
    ['--sec-dict', '#1556c9'],
    ['--sec-stats', '#00796b'],
    ['--sec-settings', '#4c58a0'],
    ['--comp-recognition', '#1f5fd6'],
    ['--comp-production', '#b3228a'],
    ['--comp-pinyin', '#b84700'],
    ['--comp-listening', '#00718a'],
  ])('%s = %s', (name, hex) => {
    expect(value(name)).toBe(hex);
  });

  it('il rosso dell’azione distruttiva non è il colore dell’accento', () => {
    expect(value('--color-danger')).not.toBe(value('--color-accent'));
  });
});
