// Test della presentazione della grammatica: formula a blocchi, differenze nelle coppie contrastive, titoli.
import { describe, expect, it } from 'vitest';
import { grammarCardsOf, REAL_CATALOG } from '../test/catalogo';
import { diffSentences, markWords, parsePattern, splitTitle } from './grammarView';
import type { PatternPart } from './grammarView';

const show = (s: { text: string; changed: boolean }[]) =>
  s.map((x) => (x.changed ? `[${x.text}]` : x.text)).join('');

describe('parsePattern', () => {
  it('parole fisse con pinyin, parti da riempire unite, gruppo facoltativo', () => {
    expect(
      parsePattern(
        '既然 + fatto noto, (soggetto +) 就 + conclusione',
        'jìrán + known fact, (S +) jiù + conclusion',
      ),
    ).toEqual<PatternPart[]>([
      { kind: 'fixed', text: '既然', pinyin: 'jìrán' },
      { kind: 'plus' },
      { kind: 'slot', text: 'fatto noto' },
      { kind: 'comma' },
      { kind: 'optional', parts: [{ kind: 'slot', text: 'soggetto' }, { kind: 'plus' }] },
      { kind: 'fixed', text: '就', pinyin: 'jiù' },
      { kind: 'plus' },
      { kind: 'slot', text: 'conclusione' },
    ]);
  });

  it('formula senza «+»: le parole cinesi separano le parti', () => {
    expect(parsePattern('A 是 B', 'A shì B')).toEqual([
      { kind: 'slot', text: 'A' },
      { kind: 'fixed', text: '是', pinyin: 'shì' },
      { kind: 'slot', text: 'B' },
    ]);
  });

  it('alternative con «/» e parola fissa facoltativa', () => {
    expect(parsePattern('在 / 正在 + verbo (+ 呢)', 'zài / zhèngzài + V (+ ne)')).toEqual(
      [
        { kind: 'fixed', text: '在', pinyin: 'zài' },
        { kind: 'or' },
        { kind: 'fixed', text: '正在', pinyin: 'zhèngzài' },
        { kind: 'plus' },
        { kind: 'slot', text: 'verbo' },
        {
          kind: 'optional',
          parts: [{ kind: 'plus' }, { kind: 'fixed', text: '呢', pinyin: 'ne' }],
        },
      ],
    );
  });

  it('se la formula in pinyin non ha la stessa forma, il pinyin resta vuoto (non si inventa)', () => {
    const parts = parsePattern('modificatore + 的 + nome', '… de + N');
    expect(parts[2]).toEqual({ kind: 'fixed', text: '的', pinyin: null });
  });

  it('ogni scheda ha almeno una parola fissa', () => {
    for (const card of grammarCardsOf(REAL_CATALOG)) {
      const flat = parsePattern(card.pattern, card.patternPinyin).flatMap((p) =>
        p.kind === 'optional' ? p.parts : [p],
      );
      expect(
        flat.some((p) => p.kind === 'fixed'),
        card.id,
      ).toBe(true);
    }
  });
});

describe('diffSentences', () => {
  it('segna la parola spostata', () => {
    const d = diffSentences('既然你累了，就你休息吧。', '既然你累了，你就休息吧。');
    expect(show(d.wrong)).toBe('既然你累了，[就]你休息吧。');
    expect(show(d.right)).toBe('既然你累了，你[就]休息吧。');
  });

  it('segna la parola sostituita', () => {
    const d = diffSentences(
      '既然明天下雨，我们就不去了。',
      '如果明天下雨，我们就不去了。',
    );
    expect(show(d.wrong)).toBe('[既然]明天下雨，我们就不去了。');
    expect(show(d.right)).toBe('[如果]明天下雨，我们就不去了。');
  });

  it('parola tolta o aggiunta', () => {
    const d = diffSentences('我是很高兴。', '我很高兴。');
    expect(show(d.wrong)).toBe('我[是]很高兴。');
    expect(show(d.right)).toBe('我很高兴。');
  });

  it('frasi uguali: nessun segno', () => {
    expect(show(diffSentences('我很好。', '我很好。').right)).toBe('我很好。');
  });
});

describe('markWords', () => {
  it('evidenzia le parole della struttura, le più lunghe prima', () => {
    expect(show(markWords('在正在看书呢', ['在', '正在', '呢']))).toBe(
      '[在][正在]看书[呢]',
    );
    expect(show(markWords('我很好', ['是']))).toBe('我很好');
  });
});

describe('splitTitle', () => {
  it('struttura e traduzione', () => {
    expect(splitTitle('既然…就…: «visto che»')).toEqual({
      head: '既然…就…',
      gloss: '«visto che»',
    });
    expect(splitTitle('Classificatori 个, 本, 只')).toEqual({
      head: 'Classificatori 个, 本, 只',
      gloss: '',
    });
  });
});
