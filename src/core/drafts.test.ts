// Test delle Bozze: motivi di incompletezza, prompt e lettura della risposta JSON con la riga degli errori.
import { describe, expect, it } from 'vitest';
import {
  averageHskLevel,
  draftReasons,
  fillPrompt,
  parseDraftResponse,
  planDraftChanges,
  selectionText,
} from './drafts';
import type { Lemma } from './model';

const lemma = (over: Partial<Lemma>): Lemma => ({
  id: over.simplified ?? 'x',
  simplified: '你好',
  pinyin: 'nǐhǎo',
  pinyinNumeric: 'ni3hao3',
  pinyinPlain: 'nihao',
  meaningsIt: ['ciao'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
  notes: '',
  categoryId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  archived: false,
  ...over,
});

describe('draftReasons', () => {
  it('riconosce significato mancante, pinyin mancante e fuori lista', () => {
    expect(draftReasons(lemma({}))).toEqual([]);
    expect(draftReasons(lemma({ meaningsIt: [] }))).toEqual(['noMeaning']);
    expect(draftReasons(lemma({ pinyin: ' ', hskState: 'fuori lista' }))).toEqual([
      'noPinyin',
      'outOfList',
    ]);
  });
});

describe('prompt e selezione', () => {
  it('mette le parole al posto di {{words}} o in fondo, e il livello medio', () => {
    const l = [
      lemma({}),
      lemma({ simplified: '谢谢', pinyin: 'xièxie', meaningsIt: [] }),
    ];
    expect(fillPrompt('Completa:\n{{words}}', l)).toBe(
      'Completa:\n你好 (nǐhǎo — ciao)\n谢谢 (xièxie)',
    );
    expect(fillPrompt('Livello {{level}}', l, 2)).toContain('Livello 2');
    expect(selectionText(l).split('\n')).toHaveLength(2);
    expect(averageHskLevel([lemma({ hskLevel: 1 }), lemma({ hskLevel: 4 })])).toBe(3);
    expect(averageHskLevel([lemma({ hskLevel: null })])).toBeNull();
  });
});

describe('parseDraftResponse', () => {
  it('legge un elenco anche dentro ```json e separa i significati', () => {
    const r = parseDraftResponse(
      '```json\n[\n{"zh":"你好","py":"nǐhǎo","it":"ciao; salve","en":["hello"]}\n]\n```',
    );
    expect(r.fatal).toBe(false);
    expect(r.issues).toEqual([]);
    expect(r.items[0]).toMatchObject({
      zh: '你好',
      it: ['ciao', 'salve'],
      en: ['hello'],
      line: 3,
    });
  });

  it('rifiuta un JSON non valido indicando la riga', () => {
    const r = parseDraftResponse('[\n{"zh":"你好",\n"py": }\n]');
    expect(r.fatal).toBe(true);
    expect(r.issues[0]).toMatchObject({ code: 'syntax' });
    expect(r.issues[0].line).toBe(3);
    expect(parseDraftResponse('   ').issues[0].code).toBe('empty');
    expect(parseDraftResponse('"ciao"').fatal).toBe(true);
  });

  it("segnala per ogni elemento l'errore e la riga, e legge gli altri", () => {
    const r = parseDraftResponse(
      '[\n{"zh":"你好","it":"ciao"},\n{"py":"x"},\n{"zh":"谢谢","en":5}\n]',
    );
    expect(r.items.map((i) => i.zh)).toEqual(['你好']);
    expect(r.issues).toEqual([
      { code: 'noZh', line: 3 },
      { code: 'badField', line: 4, detail: '谢谢: en' },
    ]);
  });
});

describe('planDraftChanges', () => {
  const archive = [lemma({ simplified: '谢谢', pinyin: '', meaningsIt: [], notes: 'a' })];
  it('mostra i campi che cambiano e non cambia quelli uguali', () => {
    const plan = planDraftChanges(
      parseDraftResponse('[{"zh":"谢谢","py":"xièxie","it":"grazie","note":"b"}]').items,
      archive,
    );
    expect(plan.changes[0].fields.map((f) => f.field)).toEqual([
      'pinyin',
      'meaningsIt',
      'notes',
    ]);
    expect(plan.changes[0].patch.notes).toBe('a\nb');
    const same = planDraftChanges([{ zh: '谢谢', line: 1, note: 'a' }], archive);
    expect(same.changes).toEqual([]);
    expect(same.unchanged).toBe(1);
  });

  it('scarta parole sconosciute e pinyin non valido con la riga', () => {
    const plan = planDraftChanges(
      [
        { zh: '龙', line: 2, it: ['drago'] },
        { zh: '谢谢', line: 5, py: 'zzz!' },
      ],
      archive,
    );
    expect(plan.changes).toEqual([]);
    expect(plan.issues.map((i) => [i.code, i.line])).toEqual([
      ['unknownWord', 2],
      ['badPinyin', 5],
    ]);
  });
});
