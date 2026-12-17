// Test del pinyin colorato per tono: ogni sillaba col suo span, testo invariato, nessun colore per il testo senza toni.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TonedPinyin } from './Pinyin';

function spans(text: string) {
  const { container } = render(<TonedPinyin text={text} />);
  return [...container.querySelectorAll('span')].map(
    (s) => [s.className, s.textContent] as const,
  );
}

describe('TonedPinyin', () => {
  it('colora ogni sillaba secondo il tono, con i segni', () => {
    expect(spans('nǐ hǎo')).toEqual([
      ['tone-3', 'nǐ'],
      ['', ' '],
      ['tone-3', 'hǎo'],
    ]);
  });

  it('colora anche con le cifre e con ü', () => {
    expect(spans('lv4 xing2')).toEqual([
      ['tone-4', 'lv4'],
      ['', ' '],
      ['tone-2', 'xing2'],
    ]);
  });

  it('il testo senza toni resta neutro', () => {
    const out = spans('hao');
    expect(out.map(([, t]) => t).join('')).toBe('hao');
    expect(out.every(([c]) => !c.startsWith('tone-'))).toBe(true);
  });
});
