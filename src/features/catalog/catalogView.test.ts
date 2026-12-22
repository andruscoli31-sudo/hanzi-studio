// Test della ricerca nel catalogo: cinese, pinyin con o senza toni, italiano con o senza accenti, ogni tipo di voce.
import { describe, expect, it } from 'vitest';
import { readCatalogItems } from '../../core/catalogo';
import { catalogFiles, TEST_CATALOG } from '../../test/catalogo';
import { catalogSearch, readLevel, readType } from './catalogView';

const text = (path: string) =>
  catalogFiles(TEST_CATALOG).find((f) => f.path === path)!.text;

describe('ricerca nel catalogo', () => {
  it('trova le parole per caratteri, pinyin e italiano', () => {
    const search = catalogSearch(
      readCatalogItems('lemmi', text('lemmi/lemmi-hsk1-01.json')),
    );
    const zh = (q: string) => search(q).map((w) => w.simplified);
    expect(zh('')).toHaveLength(10);
    for (const q of ['朋友', 'pengyou', 'péng you', 'Peng2you5', 'AMICO'])
      expect(zh(q), q).toContain('朋友');
    expect(zh('tè')).toContain('茶');
    expect(zh('te')).toContain('茶');
    expect(zh('zzz')).toEqual([]);
  });

  it('cerca anche in grammatica, errori e dialoghi', () => {
    expect(
      catalogSearch(
        readCatalogItems('grammatica', text('grammatica/grammatica-hsk1-02.json')),
      )('吗'),
    ).toHaveLength(1);
    expect(
      catalogSearch(readCatalogItems('errori', text('errori/errori-hsk1-01.json')))(
        '见面',
      ),
    ).toHaveLength(1);
    expect(
      catalogSearch(readCatalogItems('dialoghi', text('dialoghi/dialoghi-hsk1-01.json')))(
        'andiamo',
      ),
    ).toHaveLength(1);
  });

  it('un indirizzo sbagliato riporta al primo livello e alle parole', () => {
    expect([readLevel('9'), readLevel(null), readLevel('3')]).toEqual([1, 1, 3]);
    expect([readType('x'), readType('testi')]).toEqual(['lemmi', 'testi']);
  });
});
