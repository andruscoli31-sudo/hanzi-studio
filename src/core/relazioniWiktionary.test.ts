// Test del file di coppie tratte da Wiktionary (cinese): formato, tipi validi, nessuna parola legata a sé stessa.
import { describe, expect, it } from 'vitest';
import data from '../data/relazioni-wiktionary-zh.json';
import { SAVED_RELATION_KINDS } from './model';

describe('coppie da Wiktionary (cinese)', () => {
  // Nel file ogni coppia è [da, a, tipo].
  const pairs = (data.pairs as unknown as [string, string, string][]).map(
    ([from, to, kind]) => ({ from, to, kind }),
  );

  it('ha coppie valide: tipi noti, parole diverse, licenza dichiarata', () => {
    expect(pairs.length).toBeGreaterThan(1000);
    for (const p of pairs.slice(0, 500)) {
      expect((SAVED_RELATION_KINDS as readonly string[]).includes(p.kind)).toBe(true);
      expect(p.from).not.toBe(p.to);
      expect(p.from.length).toBeGreaterThan(0);
      expect(p.to.length).toBeGreaterThan(0);
    }
    expect(data.licenza).toBe('CC BY-SA 4.0');
  });
});
