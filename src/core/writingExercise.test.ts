// Test dell'esercizio di scrittura: prompt, lettura della risposta per ID, errori e frase senza la parola.
import { describe, expect, it } from 'vitest';
import {
  blankedSentence,
  buildWritingPrompt,
  parseWritingReply,
} from './writingExercise';
import type { WritingWord } from './writingExercise';

const words: WritingWord[] = [
  { zh: '学生', pinyin: 'xuésheng', meaning: 'studente' },
  { zh: '老师', pinyin: 'lǎoshī', meaning: 'insegnante' },
];

const good = `ID: 1
TESTO: 我是学生。
PINYIN: wǒ shì xuésheng.
TRADUZIONE: Sono uno studente.

ID: 2
TESTO: 老师很好。
PINYIN: lǎoshī hěn hǎo.
TRADUZIONE: L'insegnante è bravo.`;

describe('parseWritingReply', () => {
  it('lega ogni frase alla sua parola con l ID, anche se i blocchi sono in ordine diverso', () => {
    const [first, second] = good.split('\n\nID: 2');
    const reversed = `ID: 2${second}\n\n${first}`;
    const reply = parseWritingReply(reversed, words);
    expect(reply.issues).toEqual([]);
    expect(reply.items.map((i) => [i.id, i.word.zh])).toEqual([
      [1, '学生'],
      [2, '老师'],
    ]);
  });

  it('segnala un blocco mancante e non applica nulla', () => {
    const reply = parseWritingReply(good.split('ID: 2')[0], words);
    expect(reply.items).toEqual([]);
    expect(reply.issues).toEqual([
      { code: 'missingBlock', id: 2, detail: expect.any(String) },
    ]);
  });

  it('segnala ID doppio, ID sconosciuto e campi mancanti', () => {
    const text = `ID: 1
TESTO: 我是学生。
PINYIN: wǒ shì xuésheng.
ID: 1
TESTO: 学生。
PINYIN: xuésheng.
ID: 9
TESTO: 你好。
PINYIN: nǐ hǎo.
ID: 2
TESTO: 老师。`;
    const codes = parseWritingReply(text, words)
      .issues.map((i) => i.code)
      .sort();
    expect(codes).toEqual(['duplicateId', 'missingField', 'unknownId']);
  });

  it('segnala una frase che non contiene la parola', () => {
    const text = good.replace('我是学生。', '我是朋友。');
    const issue = parseWritingReply(text, words).issues[0];
    expect(issue.code).toBe('wordMissing');
    expect(issue.id).toBe(1);
  });
});

describe('buildWritingPrompt e blankedSentence', () => {
  it('il prompt elenca le parole con l ID e chiede il formato a blocchi', () => {
    const prompt = buildWritingPrompt(words, '2');
    expect(prompt).toContain('1. 学生 (xuésheng) — studente');
    expect(prompt).toContain('ID: numero della parola');
  });

  it('nasconde la parola nella frase', () => {
    const [item] = parseWritingReply(good, words).items;
    expect(blankedSentence(item)).toBe('我是＿＿。');
  });
});
