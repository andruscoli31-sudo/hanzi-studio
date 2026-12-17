// Test della scrittura a mano: confronto tra tratti, errori di ordine e direzione, candidati, esito e tratti vuoti.
// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  candidateScore,
  charPinyinMap,
  charsToWrite,
  classifyMistake,
  compareCandidate,
  emptyWrittenChar,
  evaluateWriting,
  rankCandidates,
  resample,
  strokeDistance,
} from './handwriting';
import type { CharStrokes, Point } from './handwriting';
import type { Lemma } from './model';

/** Dati reali dei tratti dal pacchetto hanzi-writer-data (Arphic PL). */
function real(char: string): CharStrokes {
  const d = JSON.parse(
    readFileSync(`node_modules/hanzi-writer-data/${char}.json`, 'utf-8'),
  ) as { medians: number[][][] };
  return { char, medians: d.medians.map((m) => m.map(([x, y]) => ({ x, y }))) };
}
const reversed = (p: Point[]) => [...p].reverse();
/** Un tratto disegnato «a mano»: la mediana spostata di qualche unità. */
const wobble = (p: Point[], dx = 12, dy = -9) =>
  p.map(({ x, y }) => ({ x: x + dx, y: y + dy }));

const shi = real('十');
const yi = real('一');
const ren = real('人');
const ri = real('日');
const pool = [
  yi,
  real('二'),
  real('三'),
  shi,
  ren,
  real('大'),
  ri,
  real('口'),
  real('木'),
  real('水'),
];

describe('confronto tra tratti', () => {
  it('ricampiona in punti equidistanti, anche con un solo punto o nessuno', () => {
    const r = resample(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      5,
    );
    expect(r.map((p) => p.x)).toEqual([0, 25, 50, 75, 100]);
    expect(resample([{ x: 3, y: 4 }], 3)).toHaveLength(3);
    expect(resample([])).toEqual([]);
  });

  it('un tratto vicino alla mediana ha distanza piccola; al contrario ha distanza grande', () => {
    const m = shi.medians[0];
    expect(strokeDistance(wobble(m), m)).toBeLessThan(30);
    expect(strokeDistance(reversed(m), m)).toBeGreaterThan(200);
    expect(strokeDistance([], m)).toBe(Infinity);
  });
});

describe('classificazione degli errori', () => {
  it('十: il verticale disegnato per primo è un errore di ordine', () => {
    const r = classifyMistake(wobble(shi.medians[1]), shi.medians, 0);
    expect(r).toEqual({ kind: 'order', matched: 1 });
  });

  it('un tratto al contrario è un errore di direzione', () => {
    expect(classifyMistake(reversed(shi.medians[0]), shi.medians, 0, true).kind).toBe(
      'direction',
    );
  });

  it('uno scarabocchio lontano da tutti i tratti è un errore di forma', () => {
    const scribble = [
      { x: 900, y: 900 },
      { x: 950, y: 50 },
      { x: 880, y: 860 },
    ];
    expect(classifyMistake(scribble, shi.medians, 0)).toEqual({
      kind: 'shape',
      matched: null,
    });
  });

  it('sull’ultimo tratto non ci sono tratti successivi: mai errore di ordine', () => {
    expect(classifyMistake(wobble(shi.medians[0]), shi.medians, 1).kind).toBe('shape');
  });
});

describe('candidati', () => {
  it('i tratti di 十 danno 十 come primo candidato, con almeno 3 candidati', () => {
    const drawn = shi.medians.map((m) => wobble(m));
    const r = rankCandidates(drawn, pool, 3);
    expect(r).toHaveLength(3);
    expect(r[0].char).toBe('十');
  });

  it('i tratti di 人 e di 日 riconoscono 人 e 日', () => {
    expect(
      rankCandidates(
        ren.medians.map((m) => wobble(m)),
        pool,
      )[0].char,
    ).toBe('人');
    expect(
      rankCandidates(
        ri.medians.map((m) => wobble(m, -15, 10)),
        pool,
      )[0].char,
    ).toBe('日');
  });

  it('l’ordine dei tratti disegnati non cambia il riconoscimento (lo controlla il motore)', () => {
    const drawn = [...shi.medians].reverse().map((m) => wobble(m));
    expect(rankCandidates(drawn, pool)[0].char).toBe('十');
  });

  it('tratti vuoti: nessun candidato', () => {
    expect(rankCandidates([], pool)).toEqual([]);
    expect(candidateScore([], yi)).toBe(Infinity);
  });

  it('un carattere ripetuto nella lista compare una volta sola', () => {
    const r = rankCandidates([wobble(yi.medians[0])], [yi, yi, real('二')], 3);
    expect(r.map((c) => c.char)).toEqual(['一', '二']);
  });

  it('il riconoscimento su 400 caratteri resta sotto i 300 ms (tempo misurato)', () => {
    const big = Array.from({ length: 40 }, () => pool)
      .flat()
      .map((c, i) => ({
        ...c,
        char: `${c.char}${i}`,
      }));
    const drawn = ri.medians.map((m) => wobble(m));
    const t0 = performance.now();
    rankCandidates(drawn, big, 3);
    const ms = performance.now() - t0;
    console.info(`Riconoscimento su ${big.length} caratteri: ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(300);
  });
});

describe('esito e feedback', () => {
  const done = (over: Partial<ReturnType<typeof emptyWrittenChar>> = {}) => ({
    ...emptyWrittenChar('十', 2),
    completed: true,
    ...over,
  });

  it('completato senza errori grafici né suggerimenti: corretto', () => {
    expect(evaluateWriting([done({ shape: 2 })])).toEqual({
      correct: true,
      graphicError: false,
    });
  });

  it('un errore di ordine o di direzione: sbagliato ed errore grafico', () => {
    expect(evaluateWriting([done({ order: 1 })])).toEqual({
      correct: false,
      graphicError: true,
    });
    expect(evaluateWriting([done({ direction: 1 })])).toEqual({
      correct: false,
      graphicError: true,
    });
  });

  it('un suggerimento, un carattere non finito o nessun carattere: sbagliato', () => {
    expect(evaluateWriting([done({ hints: 1 })]).correct).toBe(false);
    expect(evaluateWriting([done(), done({ completed: false })]).correct).toBe(false);
    expect(evaluateWriting([]).correct).toBe(false);
  });

  it('confronto tra candidato scelto e carattere atteso', () => {
    expect(compareCandidate('十', '十')).toBe(true);
    expect(compareCandidate('干', '十')).toBe(false);
    expect(compareCandidate(undefined, '十')).toBeNull();
  });

  it('caratteri da scrivere: solo i caratteri cinesi', () => {
    expect(charsToWrite('朋友')).toEqual(['朋', '友']);
    expect(charsToWrite('T恤')).toEqual(['恤']);
    expect(charsToWrite('')).toEqual([]);
  });

  it('pinyin per carattere: prima il lemma di un carattere, poi la sillaba della parola', () => {
    const l = (simplified: string, pinyin: string, pinyinNumeric: string) =>
      ({ simplified, pinyin, pinyinNumeric }) as Lemma;
    const map = charPinyinMap([
      l('朋友', 'péngyou', 'peng2you5'),
      l('友', 'yǒu', 'you3'),
      l('中国', 'Zhōngguó', 'Zhong1guo2'),
    ]);
    expect(map.get('友')).toBe('yǒu');
    expect(map.get('朋')).toBe('péng');
    expect(map.get('国')).toBe('guó');
  });
});
