// Test dell'import da Hanzi SRS: lettura del file, conversione dei campi FSRS, competenza, mappatura e idempotenza.
import { describe, expect, it } from 'vitest';
import {
  INCOMPLETE_TAG,
  LEGACY_PARAMS_VERSION,
  convertSrsEntry,
  LEGACY_COMPETENCY,
  hskFromCats,
  issueCounts,
  legacyGrade,
  legacyIds,
  legacyTime,
  parseHanziSrsBackup,
  planHanziSrsImport,
} from './hanziSrs';
import type { ExistingArchive, HanziSrsBackup, HanziSrsPlan } from './hanziSrs';
import fixtureJson from '../test/fixtures/hanzi-srs-sintetico.json';

const FIXTURE = JSON.stringify(fixtureJson);
const NOW = new Date('2026-12-17T10:00:00.000Z');
const DAY = 86_400_000;

function fixture(): HanziSrsBackup {
  const r = parseHanziSrsBackup(FIXTURE);
  if (!r.ok) throw new Error('fixture non valida');
  return r.backup;
}

const EMPTY: ExistingArchive = {
  lemmas: [],
  states: [],
  exampleLegacyIds: new Set(),
  reviewLegacyIds: new Set(),
};

let seq = 0;
const plan = (backup: HanziSrsBackup = fixture(), existing: ExistingArchive = EMPTY) =>
  planHanziSrsImport(backup, existing, {
    now: NOW,
    newId: () => `id-${++seq}`,
  });

/** L'archivio come sarebbe dopo aver scritto il piano: serve a provare la seconda importazione. */
function archiveAfter(p: HanziSrsPlan, before: ExistingArchive = EMPTY): ExistingArchive {
  return {
    lemmas: [...before.lemmas, ...p.lemmas.map((l) => l.lemma)],
    states: [...before.states, ...p.states.map((s) => s.state)],
    exampleLegacyIds: new Set([
      ...before.exampleLegacyIds,
      ...p.examples.map((e) => e.legacyId!),
    ]),
    reviewLegacyIds: new Set([
      ...before.reviewLegacyIds,
      ...p.reviews.map((r) => r.legacyId!),
    ]),
  };
}

const minimal = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ dict: [], cards: [], srs: {}, log: [], ...over });

describe('parseHanziSrsBackup', () => {
  it('legge la fixture sintetica', () => {
    const b = fixture();
    expect(b.dict).toHaveLength(20);
    expect(b.cards).toHaveLength(15);
    expect(Object.keys(b.srs)).toHaveLength(10);
    expect(b.log).toHaveLength(30);
    expect(b.skippedSections).toEqual({
      notes: 2,
      writes: 1,
      prompts: 1,
      sents: 1,
      del: 2,
    });
    expect(b.cards.find((c) => c.id === 'c14')?.dictId).toBeNull();
  });

  it('rifiuta un file che non è JSON', () => {
    expect(parseHanziSrsBackup('non è json {')).toEqual({
      ok: false,
      error: { code: 'notJson' },
    });
  });

  it('rifiuta un JSON che non è un oggetto', () => {
    expect(parseHanziSrsBackup('[1,2]')).toEqual({
      ok: false,
      error: { code: 'notObject' },
    });
  });

  it('riconosce un backup di Hanzi Studio e lo rifiuta con un messaggio a parte', () => {
    const r = parseHanziSrsBackup(
      JSON.stringify({ format: 'hanzi-studio-archive', data: {} }),
    );
    expect(r).toEqual({ ok: false, error: { code: 'hanziStudioBackup' } });
  });

  it('elenca le chiavi principali mancanti', () => {
    const r = parseHanziSrsBackup(JSON.stringify({ dict: [], cards: [] }));
    expect(r).toEqual({
      ok: false,
      error: { code: 'missingKeys', keys: ['srs', 'log'] },
    });
  });

  it('segnala le chiavi con il tipo sbagliato', () => {
    const r = parseHanziSrsBackup(minimal({ dict: {}, srs: [], set: 'x' }));
    expect(r).toEqual({
      ok: false,
      error: { code: 'wrongType', keys: ['dict', 'srs', 'set'] },
    });
  });

  it('accetta set assente, BOM iniziale e campi mancanti negli elementi', () => {
    const r = parseHanziSrsBackup(
      '\uFEFF' +
        minimal({
          dict: [{ id: 1, zh: '书' }, 'rotto', { zh: 'senza id' }],
          cards: [{ id: 'c1' }],
          log: [{ id: 'c1' }, null],
        }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.dict).toEqual([
      { id: '1', it: '', py: '', zh: '书', cat: '', tit: '', ts: undefined },
    ]);
    expect(r.backup.cards[0]).toMatchObject({
      id: 'c1',
      cats: [],
      tags: [],
      dictId: null,
    });
    expect(r.backup.malformed).toEqual({ dict: 2, cards: 0, log: 1 });
    expect(r.backup.set).toEqual({});
  });
});

describe('legacyTime', () => {
  it('converte millisecondi (anche come stringa) in ISO', () => {
    const ms = Date.UTC(2026, 2, 1, 9);
    expect(legacyTime(ms)).toBe('2026-03-01T09:00:00.000Z');
    expect(legacyTime(String(ms))).toBe('2026-03-01T09:00:00.000Z');
  });
  it('non interpreta secondi, date testuali, valori assenti o fuori dal 2000–2100', () => {
    expect(legacyTime(1_772_355_600)).toBeNull(); // secondi: non si indovina
    expect(legacyTime('2026-03-01')).toBeNull();
    expect(legacyTime(undefined)).toBeNull();
    expect(legacyTime(Date.UTC(2150, 0, 1))).toBeNull();
  });
});

describe('convertSrsEntry: un caso per ogni campo', () => {
  const last = Date.UTC(2026, 2, 1, 9);
  const valid = {
    D: 5.2,
    S: 12.5,
    due: last + 12.5 * DAY,
    last,
    first: Date.UTC(2026, 0, 15, 9),
    reps: 4,
    lapses: 1,
    lg: 3,
    u: 1,
    cons: 2,
    eerr: 0,
  };

  it('converte uno stato valido nei campi di ts-fsrs', () => {
    expect(convertSrsEntry(valid)).toEqual({
      ok: true,
      fields: {
        difficulty: 5.2,
        stability: 12.5,
        due: new Date(valid.due).toISOString(),
        lastReview: '2026-03-01T09:00:00.000Z',
        reps: 4,
        lapses: 1,
        state: 2,
        learningSteps: 0,
        scheduledDays: 13,
        elapsedDays: 0,
        firstReview: '2026-01-15T09:00:00.000Z',
      },
    });
  });

  it('accetta numeri scritti come stringhe', () => {
    const r = convertSrsEntry({ ...valid, D: '5.2', S: '12.5', reps: '4', lapses: '1' });
    expect(r.ok && r.fields.difficulty).toBe(5.2);
  });

  it.each([
    ['D', 0],
    ['D', 10.5],
    ['D', 'facile'],
    ['S', 0],
    ['S', -1],
    ['S', null],
    ['due', undefined],
    ['due', 1_772_355_600],
    ['last', undefined],
    ['last', valid.due + 1],
    ['reps', -1],
    ['reps', 2.5],
    ['lapses', -1],
    ['lapses', 'x'],
  ] as const)('%s = %j non è interpretabile: resta nuova', (field, value) => {
    expect(convertSrsEntry({ ...valid, [field]: value })).toEqual({
      ok: false,
      reason: 'invalid',
      field,
      value,
    });
  });

  it('reps = 0: mai ripassata, nessuno stato', () => {
    expect(convertSrsEntry({ ...valid, reps: 0 })).toEqual({
      ok: false,
      reason: 'neverReviewed',
    });
  });

  it('first assente: nessuna data inventata', () => {
    const r = convertSrsEntry({ ...valid, first: undefined });
    expect(r.ok && r.fields.firstReview).toBeNull();
  });
});

describe('legacyGrade: regola fissa dei voti', () => {
  it('0 diventa 1 (Ancora), 1–4 restano invariati, 5 diventa 4 (Facile)', () => {
    expect(legacyGrade(0)).toEqual({ ok: true, rating: 1, mapped: 'zeroToOne' });
    expect(legacyGrade(1)).toEqual({ ok: true, rating: 1, mapped: null });
    expect(legacyGrade(2)).toEqual({ ok: true, rating: 2, mapped: null });
    expect(legacyGrade(3)).toEqual({ ok: true, rating: 3, mapped: null });
    expect(legacyGrade(4)).toEqual({ ok: true, rating: 4, mapped: null });
    expect(legacyGrade(5)).toEqual({ ok: true, rating: 4, mapped: 'fiveToFour' });
    expect(legacyGrade('5')).toEqual({ ok: true, rating: 4, mapped: 'fiveToFour' });
  });
  it('voto vuoto (assente, null, stringa vuota) → escluso come vuoto', () => {
    for (const g of [undefined, null, '', '   ']) {
      expect(legacyGrade(g)).toEqual({ ok: false, reason: 'empty' });
    }
  });
  it('altri valori non interpretabili → esclusi come non validi', () => {
    for (const g of [6, -1, 2.5, 'good', {}]) {
      expect(legacyGrade(g)).toEqual({ ok: false, reason: 'invalid' });
    }
  });
});

describe('planHanziSrsImport sulla fixture', () => {
  const p = plan();

  it('conta tutto ciò che verrebbe importato', () => {
    expect(p.counts).toEqual({
      lemmasNew: 16, // 14 Vocaboli + 2 schede senza voce nel dizionario
      lemmasExisting: 0,
      lemmasMatchedByForm: 0,
      lemmasIncomplete: 2,
      examplesNew: 7, // 3 dalle schede + 4 Frasi
      examplesExisting: 0,
      statesNew: 7,
      statesExisting: 0,
      reviewsNew: 28,
      reviewsExisting: 0,
      gradesZeroToOne: 1, // c2, 22 feb: voto 0 → 1
      gradesFiveToFour: 0,
      reviewsUnknownKind: 2, // due risposte con k = "x", salvate come sono
      // Fixture: c1, c2 «HSK 3.0/n»; c11 «HSK 3.0/3» e «HSK3»; c5 solo «HSK2»; le altre senza HSK.
      lemmasWithLevel: 3,
      lemmasOnlyHsk2Tag: 1,
      lemmasWithoutLevel: 12,
      longTexts: 2,
      phrases: 4,
    });
  });

  it('elenca i problemi trovati', () => {
    expect(issueCounts(p.issues)).toEqual({
      missingPinyin: 1,
      missingTranslation: 1,
      cardMissingDict: 1,
      exampleWithoutChinese: 1,
      phraseWithoutLemma: 1,
      srsInvalid: 1,
      srsOfPhrase: 1,
      srsDKey: 1,
      reviewOfPhrase: 1,
      reviewUnknownCard: 1,
      reviewOkMismatch: 1,
      unknownKind: 1,
    });
    expect(p.issues.find((i) => i.kind === 'srsDKey')).toEqual({
      kind: 'srsDKey',
      legacyId: 'd_d14',
      detail: 'dict:d14',
    });
    expect(p.issues.find((i) => i.kind === 'srsInvalid')?.detail).toBe('D=0');
    expect(p.issues.find((i) => i.kind === 'unknownKind')).toEqual({
      kind: 'unknownKind',
      legacyId: 'x',
      detail: '2',
    });
    expect(p.kinds).toEqual({ s: 28, x: 2 });
    expect(p.grades).toEqual({ '0': 1, '1': 6, '2': 2, '3': 16, '4': 5 });
  });

  it('voce del dizionario + scheda → un lemma con categoria, tag, note e data originale', () => {
    const book = p.lemmas.find((l) => l.lemma.simplified === '书')!;
    expect(book.lemma).toMatchObject({
      pinyin: 'shū',
      pinyinNumeric: 'shu1',
      meaningsIt: ['libro'],
      legacyId: 'hanzisrs:dict:d1',
      notes: 'Fonte: Lezione 1',
      createdAt: new Date(Date.UTC(2026, 0, 10, 9, 1)).toISOString(),
      archived: false,
    });
    expect(book.categoryName).toBe('Scuola');
    expect(book.tags).toEqual(['base']);
    // Più categorie: la prima resta categoria, le altre diventano tag.
    const fire = p.lemmas.find((l) => l.lemma.simplified === '火')!;
    expect(fire.categoryName).toBe('Natura');
    expect(fire.tags).toEqual(['base', 'elementi']);
    expect(p.lemmas.find((l) => l.lemma.simplified === '朋友')!.lemma.notes).toBe(
      'Testo: Racconto di prova',
    );
  });

  it('voci senza pinyin o traduzione → lemmi incompleti con il tag da completare', () => {
    const pc = p.lemmas.find((l) => l.lemma.simplified === '电脑')!;
    expect(pc.incomplete).toBe(true);
    expect(pc.lemma.pinyin).toBe('');
    expect(pc.tags).toContain(INCOMPLETE_TAG);
    const weather = p.lemmas.find((l) => l.lemma.simplified === '天气')!;
    expect(weather.lemma.meaningsIt).toEqual([]);
    expect(weather.tags).toContain(INCOMPLETE_TAG);
  });

  it('schede senza voce: lemma dalla scheda, con pinyin numerico convertito', () => {
    const dog = p.lemmas.find((l) => l.lemma.simplified === '狗')!;
    expect(dog.lemma.legacyId).toBe('hanzisrs:card:c14');
    const fish = p.lemmas.find((l) => l.lemma.simplified === '鱼')!;
    expect(fish.lemma).toMatchObject({ pinyin: 'yú', legacyId: 'hanzisrs:card:c15' });
  });

  it('frasi d’esempio: dalle schede e dalle Frasi, collegate ai lemmi che contengono', () => {
    const idOf = (zh: string) =>
      p.lemmas.find((l) => l.lemma.simplified === zh)!.lemma.id;
    const fromCard = p.examples.find((e) => e.legacyId === 'hanzisrs:card:c1:ex')!;
    expect(fromCard).toMatchObject({
      chinese: '我看书。',
      translationIt: 'Leggo un libro.',
      lemmaIds: [idOf('书')],
    });
    // exPy senza caratteri: frase con solo pinyin, segnalata.
    expect(p.examples.find((e) => e.legacyId === 'hanzisrs:card:c2:ex')).toMatchObject({
      chinese: '',
      pinyin: 'wǒ hē shuǐ',
    });
    const phrase = p.examples.find((e) => e.legacyId === 'hanzisrs:dict:f1')!;
    expect(phrase.chinese).toBe('我喝水。');
    expect(new Set(phrase.lemmaIds)).toEqual(new Set([idOf('喝'), idOf('水')]));
    expect(p.examples.find((e) => e.legacyId === 'hanzisrs:dict:f4')!.lemmaIds).toEqual(
      [],
    );
    // I testi lunghi non diventano né lemmi né frasi.
    expect(p.examples.some((e) => e.legacyId?.includes(':t1'))).toBe(false);
  });

  it('stati di ripasso nella competenza riconoscimento, con la data della prima risposta', () => {
    // Regola fissa: tutti gli stati importati vanno a «riconoscimento», qualunque sia la configurazione.
    expect(p.states.length).toBeGreaterThan(0);
    expect(p.states.every((x) => x.state.competency === LEGACY_COMPETENCY)).toBe(true);
    expect(LEGACY_COMPETENCY).toBe('recognition');
    expect(p.reviews.every((r) => r.competency === 'recognition')).toBe(true);
    const s = p.states.find((x) => x.state.legacyId === 'hanzisrs:srs:c1')!;
    expect(s.state).toMatchObject({
      competency: 'recognition',
      difficulty: 5.2,
      stability: 12.5,
      reps: 3,
      lapses: 0,
      state: 2,
      lastReview: '2026-03-01T09:00:00.000Z',
      createdAt: '2026-01-15T09:00:00.000Z',
      paramsVersion: LEGACY_PARAMS_VERSION,
    });
    // I valori senza equivalente restano nei dati grezzi (che finiscono nell'evento).
    expect(s.raw).toMatchObject({ lg: 3, u: 1, cons: 2, eerr: 0 });
  });

  it('storico: istante, voto, tempo e valori originali (k sconosciuto salvato com’è)', () => {
    const r = p.reviews.find(
      (x) => x.legacyId?.startsWith('hanzisrs:log:c1:') && x.legacy?.k === 'x',
    );
    expect(r).toMatchObject({
      competency: 'recognition',
      rating: 3,
      responseMs: 2500,
      sessionId: null,
      previousState: null,
      legacy: { source: 'hanzisrs', k: 'x', g: 3, ok: true, n: 1 },
    });
    expect(p.reviews.every((x) => x.rating >= 1 && x.rating <= 4)).toBe(true);
  });

  it('impostazioni: ret e rate registrate, il resto elencato come non migrato', () => {
    expect(p.settings).toEqual({ ret: 0.9, rate: 1 });
    expect(p.theme).toBeNull();
    expect(p.notMigrated.settingKeys).toEqual(['faces', 'keys', 'sel']);
    expect(p.notMigrated.sections).toEqual({
      notes: 2,
      writes: 1,
      prompts: 1,
      sents: 1,
      del: 2,
    });
  });

  it('gli id originali sono stabili e diversi per ogni elemento', () => {
    const all = [
      ...p.lemmas.map((l) => l.lemma.legacyId),
      ...p.examples.map((e) => e.legacyId),
      ...p.states.map((s) => s.state.legacyId),
      ...p.reviews.map((r) => r.legacyId),
    ];
    expect(new Set(all).size).toBe(all.length);
    expect(legacyIds.log('c1', 5, 's', 0)).toBe('hanzisrs:log:c1:5:s');
    expect(legacyIds.log('c1', 5, 's', 1)).toBe('hanzisrs:log:c1:5:s:1');
  });
});

describe('idempotenza', () => {
  it('importare due volte non duplica nulla', () => {
    const first = plan();
    const second = plan(fixture(), archiveAfter(first));
    expect(second.lemmas).toEqual([]);
    expect(second.examples).toEqual([]);
    expect(second.states).toEqual([]);
    expect(second.reviews).toEqual([]);
    expect(second.counts).toMatchObject({
      lemmasNew: 0,
      lemmasExisting: 16,
      examplesExisting: 7,
      statesExisting: 7,
      reviewsExisting: 28,
    });
    expect(issueCounts(second.issues).srsConflict).toBeUndefined();
  });

  it('un lemma già presente con la stessa forma riceve stati e storico invece di essere duplicato', () => {
    const existing: ExistingArchive = {
      ...EMPTY,
      lemmas: [{ id: 'mine', simplified: '书', pinyinNumeric: 'shu1', archived: false }],
    };
    const p = plan(fixture(), existing);
    expect(p.counts.lemmasMatchedByForm).toBe(1);
    expect(p.lemmas.some((l) => l.lemma.simplified === '书')).toBe(false);
    expect(
      p.states.find((s) => s.state.legacyId === 'hanzisrs:srs:c1')?.state.lemmaId,
    ).toBe('mine');
  });

  it('se la competenza ha già uno stato nato nella nuova app, quello resta e il conflitto si segnala', () => {
    const existing: ExistingArchive = {
      ...EMPTY,
      lemmas: [{ id: 'mine', simplified: '书', pinyinNumeric: 'shu1', archived: false }],
      states: [{ lemmaId: 'mine', competency: 'recognition' }],
    };
    const p = plan(fixture(), existing);
    expect(p.states.some((s) => s.state.lemmaId === 'mine')).toBe(false);
    expect(p.issues.find((i) => i.kind === 'srsConflict')?.legacyId).toBe('c1');
  });
});

describe('regole fisse: competenza, voti e tipi di ripasso', () => {
  /** Un backup minimo con una scheda e le risposte indicate. */
  const withLog = (log: Record<string, unknown>[], set: Record<string, unknown> = {}) => {
    const r = parseHanziSrsBackup(
      minimal({
        dict: [],
        cards: [{ id: 'c1', zh: '书', py: 'shu1', it: 'libro', dictId: null }],
        set,
        log: log.map((e) => ({
          id: 'c1',
          t: Date.UTC(2026, 1, 1, 10),
          g: 3,
          k: 's',
          ms: 1000,
          ok: true,
          ...e,
        })),
      }),
    );
    if (!r.ok) throw new Error('backup di prova non valido');
    return r.backup;
  };

  it('la competenza è sempre riconoscimento, anche con faces che dice il contrario', () => {
    const p1 = plan(withLog([{}], { faces: 'it' }));
    const p2 = plan(withLog([{}], {}));
    expect(p1.reviews[0].competency).toBe('recognition');
    expect(p2.reviews[0].competency).toBe('recognition');
  });

  it('voto 0 → 1 e voto 5 → 4, con il conteggio della conversione', () => {
    const p = plan(
      withLog([
        { g: 0, t: Date.UTC(2026, 1, 1, 10) },
        { g: 5, t: Date.UTC(2026, 1, 1, 11) },
      ]),
    );
    expect(p.reviews.map((r) => r.rating)).toEqual([1, 4]);
    expect(p.counts).toMatchObject({
      gradesZeroToOne: 1,
      gradesFiveToFour: 1,
      reviewsNew: 2,
    });
    expect(p.reviews[0].legacy?.g).toBe(0); // il voto originale resta nel campo legacy
  });

  it('voto vuoto: escluso e segnalato nel riepilogo, senza creare una risposta', () => {
    const p = plan(withLog([{ g: undefined }, { g: null }, { g: '' }]));
    expect(p.reviews).toEqual([]);
    expect(issueCounts(p.issues)).toEqual({ reviewEmptyGrade: 3 });
    expect(p.grades).toEqual({ '(vuoto)': 3 });
  });

  it('tipi di ripasso sconosciuti (e, i, t, c): importati senza interpretarli, con il numero di casi', () => {
    const p = plan(
      withLog([
        { k: 'e' },
        { k: 'i', t: Date.UTC(2026, 1, 1, 12) },
        { k: 't', t: Date.UTC(2026, 1, 1, 13) },
        { k: 'c', t: Date.UTC(2026, 1, 1, 14) },
        { k: 'c', t: Date.UTC(2026, 1, 1, 15) },
        { k: 's', t: Date.UTC(2026, 1, 1, 16) },
      ]),
    );
    expect(p.reviews).toHaveLength(6);
    expect(p.reviews.map((r) => r.legacy?.k)).toEqual(['e', 'i', 't', 'c', 'c', 's']);
    expect(p.counts.reviewsUnknownKind).toBe(5);
    expect(p.issues.filter((i) => i.kind === 'unknownKind')).toEqual([
      { kind: 'unknownKind', legacyId: 'e', detail: '1' },
      { kind: 'unknownKind', legacyId: 'i', detail: '1' },
      { kind: 'unknownKind', legacyId: 't', detail: '1' },
      { kind: 'unknownKind', legacyId: 'c', detail: '2' },
    ]);
  });

  it('dopo la correzione l’anteprima della fixture ha stati e ripassi diversi da zero', () => {
    const p = plan();
    expect(p.counts.statesNew).toBeGreaterThan(0);
    expect(p.counts.reviewsNew).toBeGreaterThan(0);
    expect(p.counts.statesNew + p.counts.reviewsNew).toBe(35);
  });

  it('due voci uguali nel file: un solo lemma; due schede sulla stessa voce: la seconda è segnalata', () => {
    const r = parseHanziSrsBackup(
      minimal({
        dict: [
          { id: 'a', zh: '书', py: 'shu1', it: 'libro', cat: 'Vocaboli' },
          { id: 'b', zh: '书', py: 'shū', it: 'libro', cat: 'Vocaboli' },
        ],
        cards: [
          { id: 'c1', zh: '书', dictId: 'a', tags: ['uno'] },
          { id: 'c2', zh: '书', dictId: 'a', tags: [] },
          { id: 'c3', zh: '书', dictId: 'b', tags: ['tre'] },
        ],
      }),
    );
    if (!r.ok) throw new Error();
    const p = plan(r.backup);
    expect(p.lemmas).toHaveLength(1);
    expect(p.lemmas[0].tags.sort()).toEqual(['tre', 'uno']);
    expect(issueCounts(p.issues)).toMatchObject({ duplicateInFile: 1, extraCard: 1 });
  });

  it('caratteri non cinesi in una voce: scartata e segnalata', () => {
    const r = parseHanziSrsBackup(
      minimal({ dict: [{ id: 'a', zh: 'abc', py: 'a', it: 'x', cat: 'Vocaboli' }] }),
    );
    if (!r.ok) throw new Error();
    const p = plan(r.backup);
    expect(p.lemmas).toEqual([]);
    expect(p.issues[0]).toMatchObject({ kind: 'invalidSimplified', zh: 'abc' });
  });

  it('tema della vecchia app con un equivalente', () => {
    const r = parseHanziSrsBackup(minimal({ set: { theme: 'dark', ret: 0.85 } }));
    if (!r.ok) throw new Error();
    const p = plan(r.backup);
    expect(p.theme).toBe('dark');
    expect(p.settings).toEqual({ ret: 0.85 });
    expect(p.notMigrated.settingKeys).toEqual([]);
  });

  it('backup vuoto ma valido: nessun errore', () => {
    const r = parseHanziSrsBackup(minimal());
    if (!r.ok) throw new Error();
    const p = plan(r.backup);
    expect(p.counts.lemmasNew).toBe(0);
    expect(p.issues).toEqual([]);
  });
});

describe('livello HSK 3.0 dalle categorie della scheda', () => {
  const CHARS = [
    '一',
    '二',
    '三',
    '四',
    '五',
    '六',
    '七',
    '八',
    '九',
    '十',
    '百',
    '千',
    '万',
  ];
  /** Una scheda senza voce nel dizionario, con le categorie indicate. */
  const card = (i: number, cats: string[]) => ({
    id: `h${i}`,
    zh: CHARS[i],
    py: `yi${(i % 5) + 1}`,
    it: `parola ${i}`,
    dictId: null,
    cats,
  });
  const backupWith = (cards: Record<string, unknown>[]) => {
    const r = parseHanziSrsBackup(minimal({ cards }));
    if (!r.ok) throw new Error('backup di prova non valido');
    return r.backup;
  };

  it('«HSK 3.0/1»…«HSK 3.0/9» diventano il livello 1–9 con fonte backup, non categorie', () => {
    const cards = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => card(i, [`HSK 3.0/${n}`]));
    const p = plan(backupWith(cards));
    expect(p.lemmas.map((l) => l.lemma.hskLevel)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p.lemmas.every((l) => l.lemma.hskLevelSource === 'backup')).toBe(true);
    expect(p.lemmas.every((l) => l.categoryName === null)).toBe(true);
    expect(p.lemmas.every((l) => l.tags.length === 0)).toBe(true);
    expect(p.counts).toMatchObject({
      lemmasWithLevel: 9,
      lemmasOnlyHsk2Tag: 0,
      lemmasWithoutLevel: 0,
    });
  });

  it('HSK1…HSK6 sono livelli 2.0: diventano il tag hsk2.0-n, senza livello', () => {
    const cards = [1, 2, 3, 4, 5, 6].map((n, i) => card(i, [`HSK${n}`]));
    const p = plan(backupWith(cards));
    expect(p.lemmas.map((l) => l.lemma.hskLevel)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(p.lemmas.map((l) => l.tags)).toEqual(
      [1, 2, 3, 4, 5, 6].map((n) => [`hsk2.0-${n}`]),
    );
    expect(p.lemmas.every((l) => l.lemma.hskLevelSource === undefined)).toBe(true);
    expect(p.lemmas.every((l) => l.categoryName === null)).toBe(true);
    expect(p.counts).toMatchObject({ lemmasWithLevel: 0, lemmasOnlyHsk2Tag: 6 });
  });

  it('un caso per tipo: livello 3.0, solo tag 2.0, entrambi, senza livello', () => {
    const p = plan(
      backupWith([
        card(0, ['HSK 3.0/2', 'Scuola']),
        card(1, ['hsk 3.0 / 4']), // spazi e maiuscole indifferenti
        card(2, ['HSK 3']), // 2.0 con spazio
        card(3, ['HSK2', 'HSK 3.0/1', 'Cibo']),
        card(4, ['Natura']),
        card(5, []),
      ]),
    );
    const byChar = Object.fromEntries(p.lemmas.map((l) => [l.lemma.simplified, l]));
    expect(byChar['一'].lemma.hskLevel).toBe(2);
    expect(byChar['一'].categoryName).toBe('Scuola');
    expect(byChar['二'].lemma.hskLevel).toBe(4);
    expect(byChar['三'].lemma.hskLevel).toBeNull();
    expect(byChar['三'].tags).toEqual(['hsk2.0-3']);
    expect(byChar['四'].lemma.hskLevel).toBe(1);
    expect(byChar['四'].tags).toEqual(['hsk2.0-2']);
    expect(byChar['四'].categoryName).toBe('Cibo');
    expect(byChar['五'].lemma.hskLevel).toBeNull();
    expect(byChar['五'].categoryName).toBe('Natura');
    expect(byChar['六'].lemma.hskLevel).toBeNull();
    expect(p.counts).toMatchObject({
      lemmasWithLevel: 3,
      lemmasOnlyHsk2Tag: 1,
      lemmasWithoutLevel: 2,
    });
    expect(issueCounts(p.issues)).toEqual({});
  });

  it('valori fuori scala rifiutati: nessun livello, categoria tenuta, caso segnalato', () => {
    const p = plan(
      backupWith([card(0, ['HSK 3.0/10']), card(1, ['HSK 3.0/0']), card(2, ['HSK7'])]),
    );
    expect(p.lemmas.map((l) => l.lemma.hskLevel)).toEqual([null, null, null]);
    expect(p.lemmas.map((l) => l.categoryName)).toEqual([
      'HSK 3.0/10',
      'HSK 3.0/0',
      'HSK7',
    ]);
    // «HSK7» non è un livello 2.0 (che arriva a 6): resta una categoria qualsiasi, senza segnalazione.
    expect(p.lemmas[2].tags).toEqual([]);
    expect(issueCounts(p.issues)).toEqual({ hskOutOfRange: 2 });
    expect(p.counts.lemmasWithoutLevel).toBe(3);
  });

  it('due livelli 3.0 diversi nella stessa scheda: nessun livello, caso segnalato', () => {
    const p = plan(backupWith([card(0, ['HSK 3.0/1', 'HSK 3.0/2', 'Cibo'])]));
    expect(p.lemmas[0].lemma.hskLevel).toBeNull();
    expect(p.lemmas[0].categoryName).toBe('Cibo');
    expect(p.issues).toEqual([
      {
        kind: 'hskConflict',
        legacyId: 'hanzisrs:card:h0',
        zh: '一',
        py: 'yi1',
        detail: 'HSK 3.0/1, HSK 3.0/2',
      },
    ]);
  });

  it('hskFromCats separa livello 3.0, tag 2.0 e resto', () => {
    expect(hskFromCats(['HSK 3.0/3', 'HSK3', 'Natura'])).toEqual({
      level: 3,
      hsk2Tags: ['hsk2.0-3'],
      rest: ['Natura'],
      conflict: false,
      levels: [3],
      outOfRange: [],
    });
    expect(hskFromCats(['HSK 3.0/12'])).toEqual({
      level: null,
      hsk2Tags: [],
      rest: ['HSK 3.0/12'],
      conflict: false,
      levels: [],
      outOfRange: ['HSK 3.0/12'],
    });
  });
});
