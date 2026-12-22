// Test della grammatica (fase 7c): integrità delle schede, verifica degli esercizi, coda e calcolo dello stato.
import { describe, expect, it } from 'vitest';
import { grammarCardsOf, REAL_CATALOG } from '../test/catalogo';
import {
  checkProduction,
  checkRecognition,
  checkReorder,
  checkTranslation,
  forcedRating,
  grammarQueue,
  INITIAL_GRAMMAR_IDS,
  missingRequired,
  outcomeOf,
  scheduleGrammar,
  shuffledSegments,
} from './grammar';
import { SRS_PARAMS_VERSION } from './srs';
import { normalizeAnswer } from './production';

const hasHan = (s: string) => /\p{Script=Han}/u.test(s);
/** Le 12 schede iniziali, lette dal catalogo vero. */
const GRAMMAR_CARDS = grammarCardsOf(REAL_CATALOG).filter((c) =>
  (INITIAL_GRAMMAR_IDS as readonly string[]).includes(c.id),
);
const card = (id: string) => GRAMMAR_CARDS.find((c) => c.id === id)!;
let n = 0;
const newId = () => `g${++n}`;

describe('schede di grammatica', () => {
  it('12 schede con id unici, contenuto in it e en, pinyin per ogni frase cinese, fonte o «da verificare»', () => {
    expect(GRAMMAR_CARDS).toHaveLength(12);
    expect(new Set(GRAMMAR_CARDS.map((c) => c.id)).size).toBe(12);
    for (const c of GRAMMAR_CARDS) {
      for (const b of [
        c.title,
        c.explanation,
        c.register,
        c.interference,
        ...c.conditions,
      ]) {
        expect(b.it.trim(), c.id).not.toBe('');
        expect(b.en?.trim(), c.id).toBeTruthy();
      }
      expect(c.status === 'verified' ? !!c.reference : true).toBe(true);
      expect(c.level).toBeGreaterThanOrEqual(1);
      expect(c.level).toBeLessThanOrEqual(9);
      for (const e of c.examples) expect(e.pinyin.trim(), e.zh).not.toBe('');
      for (const e of c.contrastive) {
        expect(e.wrongPinyin && e.rightPinyin, e.wrong).toBeTruthy();
      }
      expect(c.recognition.options.filter((o) => o.correct)).toHaveLength(1);
      for (const o of c.recognition.options) expect(o.pinyin, o.zh).toBeTruthy();
      expect(c.reorder.pinyin).toBeTruthy();
      expect(c.translation.pinyin).toBeTruthy();
      expect(c.examples.length).toBeGreaterThanOrEqual(2);
      expect(c.contrastive.length).toBeGreaterThanOrEqual(1);
      expect(c.production.required.length).toBeGreaterThan(0);
    }
  });

  it('le risposte previste sono coerenti con la scheda', () => {
    for (const c of GRAMMAR_CARDS) {
      // Il riordino giusto usa tutti i segmenti.
      expect(c.reorder.answers.map(normalizeAnswer)).toContain(
        normalizeAnswer(c.reorder.segments.join('')),
      );
      // Ogni traduzione accettata è giusta per la verifica automatica.
      for (const a of c.translation.answers) {
        expect(checkTranslation(c, a), `${c.id}: ${a}`).toEqual({ kind: 'correct' });
      }
      // Il primo esempio contiene tutte le parole richieste dalla produzione.
      expect(missingRequired(c.examples[0].zh, c.production.required), c.id).toEqual([]);
      expect(c.examples.every((e) => hasHan(e.zh))).toBe(true);
    }
  });
});

describe('verifica degli esercizi', () => {
  it('riconoscimento: la scelta sbagliata porta la categoria della scheda', () => {
    const c = card('classificatori');
    const right = c.recognition.options.findIndex((o) => o.correct);
    expect(checkRecognition(c, right)).toMatchObject({ correct: true });
    expect(checkRecognition(c, (right + 1) % 3)).toMatchObject({
      correct: false,
      category: 'classifier',
    });
  });

  it('riordino: ordine giusto o errore di ordine sintattico', () => {
    const c = card('ba');
    expect(checkReorder(c, ['请', '把', '门', '关上']).correct).toBe(true);
    expect(checkReorder(c, ['请', '门', '把', '关上'])).toMatchObject({
      correct: false,
      category: 'order',
    });
  });

  it('traduzione: giusta, parole della struttura mancanti, ordine, da verificare', () => {
    const c = card('jiran-jiu');
    expect(checkTranslation(c, '既然你有时间，就跟我们一起去吧。')).toEqual({
      kind: 'correct',
    });
    expect(checkTranslation(c, '你有时间，跟我们一起去吧')).toMatchObject({
      kind: 'wrong',
      category: 'logic',
      missing: ['既然', '就'],
    });
    expect(checkTranslation(c, '既然你有时间，跟我们一起就去吧')).toMatchObject({
      kind: 'wrong',
      category: 'order',
    });
    expect(checkTranslation(c, '既然你有空，就来吧')).toEqual({
      kind: 'check',
      expected: c.translation.answers[0],
    });
    expect(checkTranslation(c, '')).toMatchObject({ kind: 'wrong' });
  });

  it('produzione libera: servono il cinese e tutti i gruppi richiesti (una forma per gruppo)', () => {
    const c = card('suiran-danshi');
    expect(checkProduction(c, '虽然很难，可是我喜欢。')).toEqual({
      ok: true,
      missing: [],
    });
    expect(checkProduction(c, '虽然很难，我喜欢。')).toEqual({
      ok: false,
      missing: ['但是/可是/但'],
    });
    expect(checkProduction(c, 'suiran').ok).toBe(false);
  });

  it('un errore nella sequenza vale Again; categorie senza ripetizioni', () => {
    const ok = outcomeOf([{ step: 'recognition', answer: 'x', correct: true }]);
    expect(forcedRating(ok)).toBeNull();
    const bad = outcomeOf([
      { step: 'recognition', answer: 'x', correct: false, category: 'order' },
      { step: 'reorder', answer: 'y', correct: false, category: 'order' },
      { step: 'translation', answer: 'z', correct: false, category: 'logic' },
    ]);
    expect(bad.errors).toEqual(['order', 'logic']);
    expect(forcedRating(bad)).toBe(1);
  });

  it('i segmenti mescolati non sono mai nell’ordine giusto', () => {
    for (const c of GRAMMAR_CARDS) {
      for (let seed = 0; seed < 5; seed++) {
        const s = shuffledSegments(c.reorder.segments, seed);
        expect([...s].sort()).toEqual([...c.reorder.segments].sort());
        expect(s.join('')).not.toBe(c.reorder.segments.join(''));
      }
    }
  });
});

describe('stato e coda della grammatica', () => {
  const now = new Date('2026-12-01T10:00:00Z');

  it('lo stato usa il calcolo della fase 2 e la versione dei parametri', () => {
    const s1 = scheduleGrammar(null, 'ba', 3, now, newId);
    expect(s1).toMatchObject({ structureId: 'ba', competency: 'grammar', reps: 1 });
    expect(s1.paramsVersion).toBe(SRS_PARAMS_VERSION);
    expect('lemmaId' in s1).toBe(false);
    const later = new Date(s1.due);
    const s2 = scheduleGrammar(s1, 'ba', 1, later, newId);
    expect(s2.id).toBe(s1.id);
    expect(s2.reps).toBe(2);
    expect(s2.createdAt).toBe(s1.createdAt);
  });

  it('coda: prima le scadute, poi le mai studiate per livello; le altre restano fuori', () => {
    const due = scheduleGrammar(
      null,
      'jiran-jiu',
      1,
      new Date('2026-11-01T00:00:00Z'),
      newId,
    );
    const future = scheduleGrammar(null, 'shi', 4, now, newId);
    const q = grammarQueue(GRAMMAR_CARDS, [due, future], now).map((c) => c.id);
    expect(q[0]).toBe('jiran-jiu');
    expect(q).not.toContain('shi');
    expect(q).toHaveLength(11);
    const levels = q.slice(1).map((id) => card(id).level);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });
});
