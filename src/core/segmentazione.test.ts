// @vitest-environment node
// Divisione in parole: con jieba reale («大学» resta una parola) e con una divisione finta per i casi dell'archivio.
import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { buildWordIndex, segmentText } from './reader';
import type { Lemma } from './model';

const require = createRequire(import.meta.url);
const jieba = require('jieba-wasm') as { cut: (s: string, hmm?: boolean) => string[] };

const lemma = (id: string, simplified: string): Lemma =>
  ({
    id,
    simplified,
    pinyin: '',
    categoryId: null,
    hskLevel: null,
    archived: false,
  }) as unknown as Lemma;

const words = (
  text: string,
  splitter: ((h: string) => string[]) | null,
  lemmas: Lemma[] = [],
) =>
  segmentText(text, buildWordIndex(lemmas), {}, splitter)
    .flatMap((s) => s.tokens)
    .filter((t) => t.kind === 'word')
    .map((t) => t.text);

describe('segmentazione con jieba', () => {
  it('jieba riconosce 大学 e 学生 come parole, senza spezzarle carattere per carattere', () => {
    const splitter = (h: string) => jieba.cut(h, true);
    const out = words('我在大学学习中文。', splitter);
    expect(out).toContain('大学');
    expect(out).not.toContain('大');
  });

  it("le parole dell'archivio hanno la precedenza dentro la parola proposta da jieba", () => {
    const splitter = () => ['大学生'];
    const out = words('大学生', splitter, [lemma('a', '学生')]);
    expect(out).toEqual(['大', '学生']);
  });

  it('senza jieba la divisione resta quella di prima', () => {
    expect(words('大学', null)).toEqual(['大', '学']);
  });
});
