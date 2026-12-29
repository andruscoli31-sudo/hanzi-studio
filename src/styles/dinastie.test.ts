// Contrasto dei colori delle dinastie: testo sul fondo almeno 4,5:1, disegno sul fondo almeno 3:1.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DYNASTY_IDS } from '../core/dynasties';

const css = readFileSync('src/styles/dinastie.css', 'utf8');

function colors(id: string): Record<string, string> {
  const block = css.match(
    new RegExp(`\\.dy${id === 'shang' ? '' : `--${id}`} \\{([^}]*)\\}`),
  )![1];
  return Object.fromEntries(
    [...block.matchAll(/--dy-(\w+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]),
  );
}
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('colori delle dinastie', () => {
  it.each(DYNASTY_IDS)('%s: testo e disegno si leggono sul fondo', (id) => {
    const c = colors(id);
    expect(ratio(c.ink, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.accent, c.bg)).toBeGreaterThanOrEqual(3);
  });
});
