// Test: le coppie testo/sfondo dei token rispettano il contrasto WCAG AA (4,5:1) in entrambi i temi.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/tokens.css', 'utf-8');

function variabili(blocco: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of blocco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)) out[m[1]] = m[2];
  return out;
}

const chiaro = variabili(css.slice(0, css.indexOf('@media')));
const scuro = variabili(css.slice(css.indexOf(":root[data-theme='dark']")));

function luminanza(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasto(a: string, b: string): number {
  const [x, y] = [luminanza(a), luminanza(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const coppie: [string, string][] = [
  ['color-text', 'color-bg'],
  ['color-text', 'color-surface'],
  ['color-text-muted', 'color-bg'],
  ['color-text-muted', 'color-surface'],
  ['color-accent-contrast', 'color-accent'],
  ['color-accent', 'color-bg'],
  ['color-accent', 'color-surface'],
  ['color-accent-soft-text', 'color-accent-soft'],
  ['color-ok', 'color-surface'],
  ['color-error', 'color-surface'],
  // Catalogo: esiti sullo sfondo, frase sbagliata, dorsi vuoti, battute e segno «in archivio».
  ['color-ok', 'color-bg'],
  ['color-error', 'color-bg'],
  ['color-danger-soft-text', 'color-danger-soft'],
  ['color-text', 'color-surface-2'],
  ['color-text-muted', 'color-surface-2'],
  ['color-text', 'color-surface-3'],
];

// Colori di sezione e di competenza: testo su superficie e sfondo, e testo dell'accento sul colore pieno.
const colori = [
  'sec-train',
  'sec-dict',
  'sec-drafts-text',
  'sec-stats',
  'sec-settings',
  'comp-recognition',
  'comp-recall',
  'comp-listening',
  'comp-pinyin',
  'comp-cloze',
  'comp-writing',
  'comp-production',
  'comp-grammar',
  'tone-1',
  'tone-2',
  'tone-3',
  'tone-4',
  'tone-5',
];
// Colore non di testo (icone, barre): contrasto minimo 3:1 come da WCAG 1.4.11.
const nonTesto = ['sec-drafts'] as const;
const coppieColori: [string, string][] = colori.flatMap((c): [string, string][] => [
  [c, 'color-surface'],
  [c, 'color-bg'],
]);

describe.each([
  ['chiaro', chiaro],
  ['scuro', scuro],
])('contrasto tema %s', (_nome, v) => {
  it.each([...coppie, ...coppieColori])('%s su %s ≥ 4,5:1', (fg, bg) => {
    expect(contrasto(v[fg], v[bg])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(nonTesto.map((c): [string, string] => [c, 'color-surface']))(
    '%s su %s ≥ 3:1 (non testo)',
    (fg, bg) => {
      expect(contrasto(v[fg], v[bg])).toBeGreaterThanOrEqual(3);
    },
  );
  // Testo sul colore pieno (pulsanti, segnalini): il colore di testo dell'accento di quel tema.
  it.each(colori)("testo dell'accento su %s ≥ 4,5:1", (c) => {
    expect(contrasto(v['color-accent-contrast'], v[c])).toBeGreaterThanOrEqual(4.5);
  });
});
