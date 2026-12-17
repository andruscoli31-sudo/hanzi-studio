// Test delle funzioni pure: caratteri CJK, validazione, CSV, ricerca, piano di import, promemoria.
import { describe, expect, it } from 'vitest';
import { cleanHanzi, isValidHanzi } from './hanzi';
import { parseCsv, toCsv, BOM } from './csv';
import { validateLemmaInput, cleanLemmaInput } from './lemmaValidation';
import type { Lemma, LemmaInput } from './model';
import { pinyinNormalize, pinyinPlain, pinyinToNumeric } from './pinyin';
import { DEFAULT_SEARCH, indexLemma, searchLemmas } from './search';
import { archiveToCsv, planCsvImport, importReportCsv } from './archiveCsv';
import { shouldShowBackupReminder } from './reminder';
import { foldText } from './text';

const input = (over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified: '影响',
  pinyin: 'ying3xiang3',
  meaningsIt: ['influenza'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
  ...over,
});

let n = 0;
function lemma(over: Partial<Lemma> & { simplified: string; pinyin: string }): Lemma {
  n++;
  const iso = new Date(Date.UTC(2026, 0, n)).toISOString();
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    meaningsIt: ['x'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    createdAt: iso,
    updatedAt: iso,
    archived: false,
    ...over,
    pinyinNumeric: pinyinToNumeric(over.pinyin),
    pinyinPlain: pinyinPlain(over.pinyin),
    pinyin: pinyinNormalize(over.pinyin),
  };
}

describe('caratteri cinesi', () => {
  it('accetta solo ideogrammi CJK', () => {
    expect(isValidHanzi('影响')).toBe(true);
    expect(isValidHanzi('一点儿')).toBe(true);
    expect(isValidHanzi('abc')).toBe(false);
    expect(isValidHanzi('影a')).toBe(false);
    expect(isValidHanzi('影响！')).toBe(false);
    expect(isValidHanzi('')).toBe(false);
    expect(isValidHanzi('ひらがな')).toBe(false);
  });

  it('pulisce spazi e caratteri invisibili dell’incolla', () => {
    expect(cleanHanzi(' 影\u200B响\n')).toBe('影响');
    expect(isValidHanzi('\u00A0影响 ')).toBe(true);
  });
});

describe('validazione lemma', () => {
  it('richiede caratteri, pinyin e almeno un significato italiano', () => {
    expect(validateLemmaInput(input())).toEqual({});
    expect(validateLemmaInput(input({ simplified: '' })).simplified).toBe(
      'errors.simplifiedRequired',
    );
    expect(validateLemmaInput(input({ simplified: 'ciao' })).simplified).toBe(
      'errors.simplifiedInvalid',
    );
    expect(validateLemmaInput(input({ pinyin: '' })).pinyin).toBe(
      'errors.pinyinRequired',
    );
    expect(validateLemmaInput(input({ pinyin: 'qwerty' })).pinyin).toBe(
      'errors.pinyinInvalid',
    );
    expect(validateLemmaInput(input({ meaningsIt: ['  '] })).meaningsIt).toBe(
      'errors.meaningItRequired',
    );
  });

  it('ripulisce spazi e tag duplicati', () => {
    const c = cleanLemmaInput(
      input({ meaningsIt: [' a ', ''], tags: ['Verbo', 'verbo ', ' '] }),
    );
    expect(c.meaningsIt).toEqual(['a']);
    expect(c.tags).toEqual(['verbo']);
  });
});

describe('CSV', () => {
  it('mette le virgolette ai campi con virgole, virgolette e a capo, e aggiunge il BOM', () => {
    const csv = toCsv(
      ['a', 'b'],
      [
        ['uno, due', 'riga1\nriga2'],
        ['"citato"', 'semplice'],
      ],
    );
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toBe(
      `${BOM}a,b\r\n"uno, due","riga1\nriga2"\r\n"""citato""",semplice\r\n`,
    );
  });

  it('rilegge quello che scrive (andata e ritorno)', () => {
    const rows = [
      ['id', 'testo'],
      ['1', 'virgola, dentro'],
      ['2', 'a capo\r\ne "virgolette"'],
      ['3', ''],
    ];
    expect(parseCsv(toCsv(rows[0], rows.slice(1)))).toEqual(rows);
  });

  it('accetta file senza BOM, con LF e righe vuote', () => {
    expect(parseCsv('a,b\n1,2\n\n3,4')).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });
});

describe('ricerca', () => {
  const items = [
    lemma({
      simplified: '影响',
      pinyin: 'ying3xiang3',
      meaningsIt: ['influenza', 'influire'],
      meaningsEn: ['influence'],
      hskLevel: 3,
      categoryId: 'c1',
    }),
    lemma({
      simplified: '城市',
      pinyin: 'cheng2shi4',
      meaningsIt: ['città'],
      hskLevel: 2,
    }),
    lemma({
      simplified: '应该',
      pinyin: 'ying1gai1',
      meaningsIt: ['dovere'],
      notes: 'modale',
      archived: true,
    }),
    lemma({ simplified: '绿', pinyin: 'lv4', meaningsIt: ['verde'], hskLevel: 3 }),
  ].map((l, i) => indexLemma(l, i === 0 ? ['t1'] : []));
  const s = (over: Partial<typeof DEFAULT_SEARCH>) =>
    searchLemmas(items, { ...DEFAULT_SEARCH, ...over }).map((l) => l.simplified);

  it('cerca per caratteri, pinyin con e senza toni, significato e note', () => {
    expect(s({ query: '影' })).toEqual(['影响']);
    expect(s({ query: 'yingxiang' })).toEqual(['影响']);
    expect(s({ query: 'yǐngxiǎng' })).toEqual(['影响']);
    expect(s({ query: 'ying3' })).toEqual(['影响']);
    expect(s({ query: 'ying', archived: 'all' }).sort()).toEqual(['应该', '影响'].sort());
    expect(s({ query: 'ying1', archived: 'all' })).toEqual(['应该']);
    expect(s({ query: 'citta' })).toEqual(['城市']);
    expect(s({ query: 'INFLUENCE' })).toEqual(['影响']);
    expect(s({ query: 'modale', archived: 'all' })).toEqual(['应该']);
    expect(s({ query: 'lv4' })).toEqual(['绿']);
    expect(s({ query: 'lv' })).toEqual(['绿']);
  });

  it('filtra per archiviati, categoria, tag e HSK', () => {
    expect(s({})).not.toContain('应该');
    expect(s({ archived: 'archived' })).toEqual(['应该']);
    expect(s({ categoryId: 'c1' })).toEqual(['影响']);
    expect(s({ tagId: 't1' })).toEqual(['影响']);
    expect(s({ hskLevel: 3, sort: 'pinyin', dir: 'asc' })).toEqual(['绿', '影响']);
    expect(s({ hskLevel: 'none', archived: 'all' })).toEqual(['应该']);
  });

  it('ordina per data, pinyin e caratteri', () => {
    expect(s({ sort: 'createdAt', dir: 'asc' })).toEqual(['影响', '城市', '绿']);
    expect(s({ sort: 'createdAt', dir: 'desc' })).toEqual(['绿', '城市', '影响']);
    expect(s({ sort: 'pinyin', dir: 'asc' })).toEqual(['城市', '绿', '影响']);
    expect(s({ sort: 'simplified', dir: 'asc' })).toHaveLength(3);
  });
});

describe('piano di import CSV', () => {
  const existing = [
    {
      lemma: lemma({
        simplified: '影响',
        pinyin: 'yǐngxiǎng',
        meaningsIt: ['influenza'],
      }),
      categoryName: null,
      tagNames: [],
    },
    {
      lemma: lemma({ simplified: '城市', pinyin: 'chéngshì', meaningsIt: ['città'] }),
      categoryName: 'Luoghi',
      tagNames: ['hsk'],
    },
  ];
  let k = 0;
  const id = () => `aaaaaaaa-0000-4000-8000-${String(++k).padStart(12, '0')}`;

  it('reimportare il proprio export non crea duplicati', () => {
    const plan = planCsvImport(parseCsv(archiveToCsv(existing)), existing, id);
    expect(plan.counts).toEqual({ new: 0, update: 0, skip: 2 });
    expect(plan.rows.every((r) => r.reason === 'unchanged')).toBe(true);
  });

  it('classifica nuove, aggiornate (per id o per forma) e scartate con il motivo', () => {
    const csv = [
      'id,simplified,pinyin,meanings_it,hsk_level,tags',
      `${existing[0].lemma.id},影响,ying3xiang3,"influenza | effetto",3,`,
      ',城市,cheng2shi4,"città, metropoli",,hsk',
      ',你好,ni3hao3,ciao,1,saluti',
      ',你好,nǐhǎo,salve,,',
      ',hello,ni3,x,,',
      ',好,xyz,buono,,',
      ',好,hao3,,,',
      ',好,hao3,buono,10,',
      'non-uuid,好,hao3,buono,,',
    ].join('\n');
    const plan = planCsvImport(parseCsv(csv), existing, id);
    expect(plan.rows.map((r) => [r.line, r.outcome, r.reason])).toEqual([
      [2, 'update', 'matchedById'],
      [3, 'update', 'matchedByForm'],
      [4, 'new', 'newLemma'],
      [5, 'skip', 'duplicateInFile'],
      [6, 'skip', 'invalidSimplified'],
      [7, 'skip', 'invalidPinyin'],
      [8, 'skip', 'missingMeaning'],
      [9, 'skip', 'invalidHsk'],
      [10, 'skip', 'invalidId'],
    ]);
    expect(plan.counts).toEqual({ new: 1, update: 2, skip: 6 });
    expect(plan.rows[0].input?.meaningsIt).toEqual(['influenza', 'effetto']);
    expect(plan.rows[1].input?.meaningsIt).toEqual(['città, metropoli']);
    expect(importReportCsv(plan).split('\r\n')[1]).toContain('update,matchedById');
  });

  it('segnala le colonne obbligatorie mancanti', () => {
    expect(planCsvImport([['simplified', 'note']], [], id).missingColumns).toEqual([
      'pinyin',
      'meanings_it',
    ]);
  });

  it('mantiene l’id del file per un lemma nuovo', () => {
    const fid = 'bbbbbbbb-0000-4000-8000-000000000001';
    const plan = planCsvImport(
      parseCsv(`id,simplified,pinyin,meanings_it\n${fid},书,shu1,libro`),
      existing,
      id,
    );
    expect(plan.rows[0]).toMatchObject({ outcome: 'new', lemmaId: fid });
  });
});

describe('promemoria di backup', () => {
  const day = (d: number) => new Date(Date.UTC(2026, 0, d)).toISOString();
  it('compare dopo 7 giorni senza export e riappare 7 giorni dopo la chiusura', () => {
    expect(
      shouldShowBackupReminder(new Date(day(5)), {
        firstUseAt: day(1),
        lastExportAt: null,
        dismissedAt: null,
      }),
    ).toBe(false);
    expect(
      shouldShowBackupReminder(new Date(day(8)), {
        firstUseAt: day(1),
        lastExportAt: null,
        dismissedAt: null,
      }),
    ).toBe(true);
    expect(
      shouldShowBackupReminder(new Date(day(10)), {
        firstUseAt: day(1),
        lastExportAt: day(6),
        dismissedAt: null,
      }),
    ).toBe(false);
    expect(
      shouldShowBackupReminder(new Date(day(10)), {
        firstUseAt: day(1),
        lastExportAt: null,
        dismissedAt: day(8),
      }),
    ).toBe(false);
    expect(
      shouldShowBackupReminder(new Date(day(15)), {
        firstUseAt: day(1),
        lastExportAt: null,
        dismissedAt: day(8),
      }),
    ).toBe(true);
    expect(
      shouldShowBackupReminder(new Date(day(15)), {
        firstUseAt: null,
        lastExportAt: null,
        dismissedAt: null,
      }),
    ).toBe(false);
  });
});

describe('foldText', () => {
  it('toglie accenti e maiuscole', () => {
    expect(foldText(' Città ')).toBe('citta');
  });
});
