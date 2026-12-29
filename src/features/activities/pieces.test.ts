// Test: la punteggiatura resta attaccata alla parola giusta e non si perde nessun carattere.
import { describe, expect, it } from 'vitest';
import type { Token } from '../../core/reader';
import { piecesOf } from './pieces';

const tokens = (parts: string[]) =>
  parts.map(
    (text) => ({ kind: /\p{Script=Han}/u.test(text) ? 'word' : 'other', text }) as Token,
  );

describe('pezzi di una frase', () => {
  it('chiude con la parola prima, apre con quella dopo', () => {
    const list = tokens(['他', '说', '：“', '姑娘', '，', '你', '。”']);
    const pieces = piecesOf(list);
    const text = pieces.map(
      (p) => p.before + (p.word === null ? '' : list[p.word].text) + p.after,
    );
    expect(text).toEqual(['他', '说：', '“姑娘，', '你。”']);
  });

  it('segni soli e frase vuota', () => {
    expect(piecesOf(tokens(['……']))).toEqual([{ before: '', word: null, after: '……' }]);
    expect(piecesOf([])).toEqual([]);
  });
});
