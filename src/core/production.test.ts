// Test della produzione scritta: normalizzazione, alternative accettate, tipi di errore e «da verificare».
import { describe, expect, it } from 'vitest';
import type { Example, Lemma } from './model';
import {
  availableKinds,
  buildProductionExercise,
  contestedForm,
  evaluateProduction,
  normalizeAnswer,
} from './production';

const lemma = (over: Partial<Lemma>): Lemma => ({
  id: 'x',
  simplified: '学生',
  pinyin: 'xuéshēng',
  pinyinNumeric: 'xue2sheng1',
  pinyinPlain: 'xuesheng',
  meaningsIt: ['studente'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
  notes: '',
  categoryId: null,
  createdAt: '',
  updatedAt: '',
  archived: false,
  ...over,
});

const example = (over: Partial<Example> = {}): Example => ({
  id: 'e1',
  lemmaIds: ['x'],
  chinese: '我是学生。',
  pinyin: 'wǒ shì xuéshēng',
  translationIt: 'Sono uno studente.',
  createdAt: '',
  ...over,
});

const student = lemma({ id: 'x' });
const teacher = lemma({
  id: 't',
  simplified: '老师',
  pinyin: 'lǎoshī',
  pinyinNumeric: 'lao3shi1',
  pinyinPlain: 'laoshi',
  meaningsIt: ['insegnante'],
});
const archive = [student, teacher];

describe('normalizeAnswer', () => {
  it('toglie spazi e punteggiatura cinese e occidentale, e uniforma la larghezza', () => {
    expect(normalizeAnswer(' 我 是 学生。')).toBe('我是学生');
    expect(normalizeAnswer('我是学生.')).toBe('我是学生');
    expect(normalizeAnswer('我是学生！')).toBe('我是学生');
    expect(normalizeAnswer('ＡＢＣ')).toBe('abc');
  });

  it('pinyin con diacritici o con numeri dà la stessa forma', () => {
    expect(normalizeAnswer('xuéshēng')).toBe(normalizeAnswer('xue2sheng1'));
    expect(normalizeAnswer('Xué shēng')).toBe('xue2sheng1');
  });

  it('forma contestata: solo spazi esterni e larghezza', () => {
    expect(contestedForm('  学生 ')).toBe('学生');
  });
});

describe('esercizi', () => {
  it('senza frasi utili c’è solo «dal significato»', () => {
    expect(availableKinds(student, [])).toEqual(['fromMeaning']);
    expect(availableKinds(student, [example()])).toEqual([
      'fromMeaning',
      'complete',
      'translate',
    ]);
  });

  it('la rotazione cambia tipo di esercizio', () => {
    const kinds = [0, 1, 2].map(
      (r) => buildProductionExercise(student, [example()], r).kind,
    );
    expect(kinds).toEqual(['fromMeaning', 'complete', 'translate']);
  });
});

describe('evaluateProduction', () => {
  const fromMeaning = buildProductionExercise(student, [], 0);
  const translate = buildProductionExercise(student, [example()], 2);

  it('giusta: i caratteri del lemma, anche con spazi e punteggiatura', () => {
    expect(evaluateProduction(' 学生。', fromMeaning, archive).verdict).toBe('correct');
  });

  it('giusta: un’alternativa accettata del lemma o della frase', () => {
    const withAlt = buildProductionExercise(lemma({ acceptedAnswers: ['学员'] }), [], 0);
    expect(evaluateProduction('学员', withAlt, archive).verdict).toBe('correct');
    const tr = buildProductionExercise(
      student,
      [example({ acceptedAnswers: ['我是一个学生'] })],
      2,
    );
    expect(evaluateProduction('我是一个学生！', tr, archive).verdict).toBe('correct');
    expect(evaluateProduction('我是学生', translate, archive).verdict).toBe('correct');
  });

  it('vuota = sbagliata', () => {
    expect(evaluateProduction('  ', fromMeaning, archive)).toMatchObject({
      verdict: 'wrong',
      reason: 'empty',
    });
  });

  it('pinyin al posto dei caratteri = errore di pinyin', () => {
    expect(evaluateProduction('xuésheng', fromMeaning, archive)).toMatchObject({
      verdict: 'wrong',
      errorKind: 'pinyin',
    });
    expect(evaluateProduction('xue2sheng1', fromMeaning, archive)).toMatchObject({
      verdict: 'wrong',
      errorKind: 'pinyin',
      reason: 'pinyinOnly',
    });
    expect(evaluateProduction('xue4sheng3', fromMeaning, archive)).toMatchObject({
      verdict: 'wrong',
      errorKind: 'pinyin',
      reason: 'tones',
    });
  });

  it('un’altra parola dell’archivio = errore di significato', () => {
    expect(evaluateProduction('老师', fromMeaning, archive)).toMatchObject({
      verdict: 'wrong',
      errorKind: 'meaning',
      reason: 'otherWord',
    });
  });

  it('un solo carattere diverso = errore di carattere', () => {
    expect(evaluateProduction('学主', fromMeaning, archive)).toMatchObject({
      verdict: 'wrong',
      errorKind: 'character',
      reason: 'oneChar',
    });
  });

  it('una traduzione diversa non nota = da verificare', () => {
    expect(evaluateProduction('我是大学生', translate, archive).verdict).toBe(
      'unverified',
    );
    expect(evaluateProduction('ciao', translate, archive).verdict).toBe('unverified');
  });
});
