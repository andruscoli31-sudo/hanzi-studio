// Frasi della mascotte: almeno venti, complete nelle due lingue, varie e scelte senza ripetersi.
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import it_ from '../../i18n/it.json';
import { PHRASES, pickPhrase, timeGreeting } from './phrases';

describe('frasi della mascotte', () => {
  const used = new Set<string>([
    ...Object.values(PHRASES).flat(),
    ...['morning', 'afternoon', 'evening'],
  ]);
  it('sono almeno venti, tutte usate e complete', () => {
    expect(used.size).toBeGreaterThanOrEqual(20);
    for (const say of [it_.pond.say, en.pond.say] as Record<
      string,
      { zh: string; py: string; tr: string }
    >[]) {
      expect(new Set(Object.keys(say))).toEqual(used);
      for (const p of Object.values(say)) {
        expect(p.zh).toMatch(/\p{Script=Han}/u);
        expect(p.py && p.tr).toBeTruthy();
      }
    }
  });
  it('non ripete la frase appena detta', () => {
    for (const r of [0, 0.4, 0.99])
      expect(pickPhrase('goal', 'great', () => r)).not.toBe('great');
  });
  it('saluta secondo l’ora', () => {
    expect([8, 14, 21].map(timeGreeting)).toEqual(['morning', 'afternoon', 'evening']);
  });
});
