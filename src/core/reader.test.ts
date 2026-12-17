// Test del lettore: divisione in parole, livello di conoscenza, metadati, file di testo e testo proposto.
import { describe, expect, it } from 'vitest';
import type { Lemma, SrsState } from './model';
import {
  buildWordIndex,
  groupStates,
  knowledgeOf,
  segmentText,
  suggestReading,
  textFromFile,
  textMetadata,
  validateText,
} from './reader';
import type { ReadingText } from './reader';

const lemma = (
  id: string,
  simplified: string,
  hskLevel: Lemma['hskLevel'] = null,
): Lemma => ({
  id,
  simplified,
  pinyin: 'x',
  pinyinNumeric: 'x1',
  pinyinPlain: 'x',
  meaningsIt: [id],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel,
  notes: '',
  categoryId: null,
  createdAt: `2026-01-0${id.length}T00:00:00.000Z`,
  updatedAt: '',
  archived: false,
});

const state = (lemmaId: string, stability: number): SrsState => ({
  id: `${lemmaId}:recognition`,
  lemmaId,
  competency: 'recognition',
  due: '',
  stability,
  difficulty: 5,
  reps: 1,
  lapses: 0,
  state: 2,
  lastReview: null,
  paramsVersion: 'x',
  learningSteps: 0,
  scheduledDays: 1,
  elapsedDays: 0,
  createdAt: '',
  updatedAt: '',
});

const lemmas = [
  lemma('wo', '我', 1),
  lemma('xihuan', '喜欢', 1),
  lemma('xi', '喜', 4),
  lemma('zhongguo', '中国', 1),
  lemma('zhongguoren', '中国人', 2),
];
const index = buildWordIndex(lemmas);
const words = (body: string, extra = {}) =>
  segmentText(body, index, extra)
    .flatMap((s) => s.tokens)
    .filter((t) => t.kind === 'word')
    .map((t) => t.text);

describe('segmentText', () => {
  it('sceglie la parola più lunga dell’archivio', () => {
    expect(words('我喜欢中国人')).toEqual(['我', '喜欢', '中国人']);
  });

  it('i caratteri senza corrispondenza restano singoli', () => {
    expect(words('我爱中国')).toEqual(['我', '爱', '中国']);
  });

  it('divide le frasi sulla punteggiatura finale e tiene la punteggiatura nella frase', () => {
    const s = segmentText('我喜欢中国。我爱你！', index);
    expect(s).toHaveLength(2);
    expect(s[0].tokens.map((t) => t.text).join('')).toBe('我喜欢中国。');
  });

  it('parole unite e divise a mano', () => {
    expect(words('我爱你', { customWords: ['爱你'] })).toEqual(['我', '爱你']);
    expect(words('我喜欢', { splitWords: ['喜欢'] })).toEqual(['我', '喜', '欢']);
  });

  it('collega le parole ai lemmi e ignora quelli archiviati', () => {
    const idx = buildWordIndex([...lemmas, { ...lemma('ai', '爱'), archived: true }]);
    const tok = segmentText('爱', idx)[0].tokens[0];
    expect(tok.kind === 'word' && tok.lemmaId).toBe(null);
  });
});

describe('knowledgeOf e metadati', () => {
  const states = groupStates([state('wo', 30), state('xihuan', 2)]);

  it('quattro livelli secondo la soglia', () => {
    expect(knowledgeOf(null, states, 7)).toBe('unknown');
    expect(knowledgeOf('zhongguo', states, 7)).toBe('new');
    expect(knowledgeOf('xihuan', states, 7)).toBe('learning');
    expect(knowledgeOf('wo', states, 7)).toBe('known');
    expect(knowledgeOf('xihuan', states, 1)).toBe('known');
  });

  it('lunghezza, parole nuove, percentuale nota, livello stimato', () => {
    const byId = new Map(lemmas.map((l) => [l.id, l]));
    const meta = textMetadata(
      segmentText('我喜欢中国。我爱你。', index),
      byId,
      states,
      7,
    );
    expect(meta.length).toBe(8);
    expect(meta.words).toBe(6); // 我 喜欢 中国 我 爱 你
    expect(meta.newLemmas).toBe(3); // 中国 (non studiata), 爱, 你
    expect(meta.knownPercent).toBe(33);
    expect(meta.estimatedLevel).toBe(1);
  });

  it('senza stima se meno di metà delle parole ha un livello', () => {
    const plain = [lemma('a', '你'), lemma('b', '好'), lemma('c', '们', 3)];
    const idx = buildWordIndex(plain);
    const meta = textMetadata(
      segmentText('你好们', idx),
      new Map(plain.map((l) => [l.id, l])),
      new Map(),
      7,
    );
    expect(meta.estimatedLevel).toBe(null);
  });
});

describe('file e validazione', () => {
  it('titolo dal nome, a capo uniformi, niente BOM', () => {
    expect(textFromFile('Storia.txt', '\uFEFF我\r\n你\r')).toEqual({
      title: 'Storia',
      body: '我\n你',
      source: '',
    });
  });

  it('servono titolo, caratteri cinesi e fonte', () => {
    expect(validateText({ title: '', body: '我', source: 's' })).toBe(
      'reader.errors.title',
    );
    expect(validateText({ title: 't', body: 'ciao', source: 's' })).toBe(
      'reader.errors.noChinese',
    );
    expect(validateText({ title: 't', body: '我', source: ' ' })).toBe(
      'reader.errors.source',
    );
    expect(validateText({ title: 't', body: '我', source: 'mio' })).toBe(null);
  });
});

describe('suggestReading', () => {
  const text = (id: string, body: string): ReadingText => ({
    id,
    title: id,
    body,
    source: 's',
    customWords: [],
    splitWords: [],
    createdAt: '',
    updatedAt: '',
    archived: false,
  });
  const states = groupStates([
    state('wo', 30),
    state('xihuan', 30),
    state('zhongguo', 30),
  ]);

  it('sceglie il testo breve che riusa più lemmi ripassati', () => {
    const s = suggestReading(
      [text('a', '我喜欢。'), text('b', '我喜欢中国。')],
      ['wo', 'xihuan', 'zhongguo'],
      index,
      states,
      new Set(),
    );
    expect(s).toEqual({ kind: 'text', textId: 'b', reused: 3 });
  });

  it('scarta testi lunghi o con troppe parole sconosciute; poi le frasi d’esempio', () => {
    const long = text('long', '我喜欢中国。'.repeat(100));
    const hard = text('hard', '我爱你他她它们吗');
    expect(
      suggestReading([long, hard], ['wo', 'xihuan'], index, states, new Set(['xihuan'])),
    ).toEqual({ kind: 'examples', lemmaIds: ['xihuan'] });
    expect(suggestReading([long], ['wo'], index, states, new Set())).toBe(null);
    expect(suggestReading([], [], index, states, new Set(['wo']))).toBe(null);
  });
});
