// Test di textImport: lettura dei fogli .xlsx (generati nel test), tipi di file e parole nuove.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildWordIndex, segmentText } from './reader';
import type { Lemma } from './model';
import { importKind, newWordsOf, spreadsheetToText } from './textImport';

function lemma(simplified: string, id: string): Lemma {
  return {
    id,
    simplified,
    createdAt: '2026-01-01T00:00:00.000Z',
    archived: false,
  } as unknown as Lemma;
}

describe('importKind', () => {
  it('riconosce i formati accettati', () => {
    expect(importKind('a.TXT')).toBe('text');
    expect(importKind('b.csv')).toBe('text');
    expect(importKind('c.xlsx')).toBe('spreadsheet');
    expect(importKind('d.pdf')).toBeNull();
  });
});

describe('spreadsheetToText', () => {
  it('legge tutte le righe di tutti i fogli, con celle separate da tab', async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['我', 'wǒ'],
        ['你', 'nǐ'],
      ]),
      'Uno',
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['好']]), 'Due');
    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    expect(await spreadsheetToText(bytes)).toBe('我\twǒ\n你\tnǐ\n好');
  });
});

describe('file di esempio', () => {
  it('src/test/fixtures/testi-sintetico.xlsx dà il testo di riferimento, carattere per carattere', async () => {
    // Riferimento ricavato con xlsx 0.18.5: un cambio di versione o di libreria non deve cambiarlo.
    const file = readFileSync('src/test/fixtures/testi-sintetico.xlsx');
    const bytes = new Uint8Array(file).buffer;
    expect((await spreadsheetToText(bytes)).split('\n')).toEqual([
      '我\twǒ\tio\t1\t1.5\tTRUE\t25%',
      '学习\txuéxí\tstudiare, imparare\t-3\t0.333333333\tFALSE\t-2',
      '"他说：""你好"""\ttā shuō\t"a capo',
      'nella cella"\t\t\tfine\t',
      '"tab\tinterno"\t\t\t007\t1234567.891\t2026-01-15\t',
      '第二张表',
      '今天天气很好。',
    ]);
  });
});

describe('newWordsOf', () => {
  it('elenca i caratteri senza lemma, una volta sola, nell ordine di comparsa', () => {
    const index = buildWordIndex([lemma('我', 'l1')]);
    const sentences = segmentText('我喜欢茶。我爱你。', index);
    expect(newWordsOf(sentences)).toEqual(['喜', '欢', '茶', '爱', '你']);
  });

  it('non conta le parole già in archivio', () => {
    const index = buildWordIndex([lemma('喜欢', 'l2')]);
    expect(newWordsOf(segmentText('我喜欢', index))).toEqual(['我']);
  });
});
