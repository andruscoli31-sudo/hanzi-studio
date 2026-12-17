// Test delle Bozze: formato «caratteri;pinyin;tag;traduzione. frase», righe degli errori, anteprima e prompt.
import { describe, expect, it } from 'vitest';
import {
  averageHskLevel,
  draftReasons,
  fillPrompt,
  listWithoutLevel,
  parseDraftLines,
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

describe('draftReasons e prompt', () => {
  it('riconosce significato mancante e pinyin mancante; il livello HSK non è un motivo', () => {
    expect(draftReasons(lemma({}))).toEqual([]);
    expect(draftReasons(lemma({ meaningsIt: [] }))).toEqual(['noMeaning']);
    expect(draftReasons(lemma({ pinyin: ' ', hskState: 'fuori lista' }))).toEqual([
      'noPinyin',
    ]);
    expect(draftReasons(lemma({ hskLevel: null, hskState: 'fuori lista' }))).toEqual([]);
  });

  it('la cartella «Senza livello HSK» contiene solo parole complete senza livello', () => {
    const l = [
      lemma({ simplified: '王', hskLevel: null }),
      lemma({ simplified: '北京', hskLevel: null, meaningsIt: [] }),
      lemma({ simplified: '你', hskLevel: 1 }),
    ];
    expect(listWithoutLevel(l).map((x) => x.simplified)).toEqual(['王']);
  });

  it('mette le parole nel prompt e il livello medio', () => {
    const l = [
      lemma({}),
      lemma({ simplified: '谢谢', pinyin: 'xièxie', meaningsIt: [] }),
    ];
    expect(fillPrompt('Completa:\n{{words}}', l)).toBe(
      'Completa:\n你好 (nǐhǎo — ciao)\n谢谢 (xièxie)',
    );
    expect(selectionText(l).split('\n')).toHaveLength(2);
    expect(averageHskLevel([lemma({ hskLevel: 1 }), lemma({ hskLevel: 4 })])).toBe(3);
  });
});

describe('parseDraftLines', () => {
  it('legge il formato del prompt: caratteri, pinyin, tag, traduzione e frase', () => {
    const r = parseDraftLines('学生;xuésheng;HSK1;studente (人). 我是学生。');
    expect(r.issues).toEqual([]);
    expect(r.items[0]).toEqual({
      line: 1,
      zh: '学生',
      py: 'xuésheng',
      level: 1,
      it: 'studente (人)',
      example: '我是学生。',
    });
  });

  it('i campi vuoti restano vuoti ma i punti e virgola sono obbligatori; le righe vuote si ignorano', () => {
    const r = parseDraftLines('水;;;acqua\n\n火;huǒ;;');
    expect(r.issues).toEqual([]);
    expect(r.items[0]).toMatchObject({
      zh: '水',
      py: '',
      level: null,
      it: 'acqua',
      example: '',
    });
    expect(r.items[1]).toMatchObject({ zh: '火', py: 'huǒ', it: '' });
  });

  it('segnala la riga con meno di 4 campi, e non legge le altre come "applicabili" finché non sono giuste', () => {
    const r = parseDraftLines('学生;xuésheng;HSK1;studente\n山;shān;studente');
    expect(r.issues).toEqual([{ code: 'badFields', line: 2, detail: '3' }]);
    expect(r.items).toHaveLength(1);
  });

  it('segnala caratteri, pinyin e tag non validi con il numero di riga', () => {
    const r = parseDraftLines(
      'abc;ma1;HSK1;x\n山;zzz1x!;HSK2;y\n口;kǒu;HSK12;z\n日;rì;HSK3;giorno',
    );
    expect(r.issues.map((i) => [i.code, i.line])).toEqual([
      ['noZh', 1],
      ['badPinyin', 2],
      ['badTag', 3],
    ]);
  });

  it('segnala le parole ripetute e il testo vuoto', () => {
    expect(parseDraftLines('水;shuǐ;HSK1;acqua\n水;shuǐ;HSK1;acqua').issues).toEqual([
      { code: 'duplicate', line: 2, detail: '水 (riga 1)' },
    ]);
    expect(parseDraftLines('  \n\n').issues).toEqual([{ code: 'empty', line: 1 }]);
  });
});

describe('planDraftChanges', () => {
  const archive = [
    lemma({ simplified: '水', pinyin: '', meaningsIt: [], hskLevel: null, notes: 'a' }),
  ];

  it("completa una parola esistente e non tocca il livello se c'è già", () => {
    const plan = planDraftChanges(
      parseDraftLines('水;shuǐ;HSK3;acqua. 我喝水。').items,
      archive,
    );
    expect(plan.changes).toHaveLength(1);
    expect(plan.changes[0]).toMatchObject({ kind: 'update', lemmaId: '水' });
    expect(plan.changes[0].fields.map((f) => f.field)).toEqual([
      'pinyin',
      'meaningsIt',
      'hskLevel',
      'example',
    ]);
    const withLevel = planDraftChanges(parseDraftLines('你好;nǐhǎo;HSK3;ciao').items, [
      lemma({ hskLevel: 1 }),
    ]);
    // Pinyin e significato sono già uguali e il livello c'è: nessuna modifica.
    expect(withLevel.changes).toEqual([]);
    expect(withLevel.unchanged).toBe(1);
  });

  it('una parola nuova diventa una creazione; una identica non dà modifiche', () => {
    const plan = planDraftChanges(
      parseDraftLines('谢谢;xièxie;HSK1;grazie').items,
      archive,
    );
    expect(plan.changes[0]).toMatchObject({ kind: 'create', lemmaId: null, zh: '谢谢' });
    const same = planDraftChanges(parseDraftLines('你好;nǐhǎo;HSK1;ciao').items, [
      lemma({}),
    ]);
    expect(same.changes).toEqual([]);
    expect(same.unchanged).toBe(1);
  });
});
