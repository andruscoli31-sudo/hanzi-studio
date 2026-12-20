// Test: i token di colore chiave corrispondono alla palette rinnovata (decisione registrata in docs/decisioni-porting.md).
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
    ['--color-bg', '#f6f5f2'],
    ['--color-surface', '#ffffff'],
    ['--color-text', '#1c1b19'],
    ['--color-border', '#d6d2c9'],
    ['--color-accent', '#0f6b63'],
    ['--color-danger', '#b42318'],
    ['--sec-train', '#0f6b63'],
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

  it('il rosso dell’azione distruttiva non è il colore dell’accento', () => {
    expect(value('--color-danger')).not.toBe(value('--color-accent'));
  });
});
