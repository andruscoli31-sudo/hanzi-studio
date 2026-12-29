// Test degli esercizi: opzioni sbagliate dello stesso gruppo, nessun duplicato, frase con lacuna, ripetibilità.
import { describe, expect, it } from 'vitest';
import type { Example, Lemma } from './model';
import {
  buildExercise,
  clozeSegments,
  hashString,
  pickClozeExample,
  pickDistractors,
  seededRandom,
} from './exercises';

function lemma(id: string, over: Partial<Lemma> = {}): Lemma {
  return {
    id,
    simplified: `字${id}`,
    pinyin: `zì${id}`,
    pinyinNumeric: `zi4 ${id}`,
    pinyinPlain: 'zi',
    meaningsIt: [`senso ${id}`],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archived: false,
    ...over,
  };
}

const target = lemma('t', { hskLevel: 2, categoryId: 'casa', partOfSpeech: 'noun' });
const rng = () => seededRandom(7);

describe('pickDistractors', () => {
  it('sceglie lemmi dello stesso livello HSK o categoria, mai quelli senza nulla in comune se bastano', () => {
    const same = [
      lemma('a', { hskLevel: 2, categoryId: 'casa' }),
      lemma('b', { hskLevel: 2 }),
      lemma('c', { categoryId: 'casa' }),
      lemma('d', { hskLevel: 2, categoryId: 'cibo' }),
    ];
    const other = Array.from({ length: 20 }, (_, i) =>
      lemma(`o${i}`, { hskLevel: 5, categoryId: 'viaggi' }),
    );
    for (let seed = 1; seed <= 30; seed++) {
      const picked = pickDistractors(
        target,
        [...other, ...same],
        'recall',
        seededRandom(seed),
      );
      expect(picked).toHaveLength(3);
      for (const l of picked) {
        expect(l.hskLevel === 2 || l.categoryId === 'casa').toBe(true);
      }
      // il lemma con livello e categoria uguali ha la precedenza e c'è sempre
      expect(picked.map((l) => l.id)).toContain('a');
    }
  });

  it('se il gruppo non basta completa con gli altri lemmi', () => {
    const pool = [lemma('a', { hskLevel: 2 }), lemma('x'), lemma('y'), lemma('z')];
    const picked = pickDistractors(target, pool, 'recall', rng());
    expect(picked).toHaveLength(3);
    expect(picked[0].id).toBe('a');
  });

  it('esclude la risposta, i lemmi archiviati e le opzioni identiche alla risposta', () => {
    const pool = [
      target,
      lemma('arch', { hskLevel: 2, archived: true }),
      lemma('uguale', { hskLevel: 2, simplified: target.simplified }),
      lemma('ok1', { hskLevel: 2 }),
    ];
    const picked = pickDistractors(target, pool, 'recall', rng());
    expect(picked.map((l) => l.id)).toEqual(['ok1']);
  });

  it('per il pinyin non propone due volte lo stesso pinyin (omofoni identici)', () => {
    const pool = [
      lemma('h1', { hskLevel: 2, pinyin: 'shì' }),
      lemma('h2', { hskLevel: 2, pinyin: 'shì' }),
      lemma('same', { hskLevel: 2, pinyin: target.pinyin }),
      lemma('h3', { hskLevel: 2, pinyin: 'shí' }),
    ];
    const picked = pickDistractors(target, pool, 'pinyin', rng());
    expect(new Set(picked.map((l) => l.pinyin)).size).toBe(picked.length);
    expect(picked.map((l) => l.pinyin)).not.toContain(target.pinyin);
    expect(picked).toHaveLength(2);
  });

  it('a parità di gruppo preferisce la stessa parte del discorso', () => {
    const pool = [
      lemma('v1', { hskLevel: 2, partOfSpeech: 'verb' }),
      lemma('n1', { hskLevel: 2, partOfSpeech: 'noun' }),
      lemma('v2', { hskLevel: 2, partOfSpeech: 'verb' }),
      lemma('v3', { hskLevel: 2, partOfSpeech: 'verb' }),
    ];
    for (let seed = 1; seed < 20; seed++) {
      expect(
        pickDistractors(target, pool, 'recall', seededRandom(seed)).map((l) => l.id),
      ).toContain('n1');
    }
  });

  it('è ripetibile con lo stesso seme', () => {
    const pool = Array.from({ length: 30 }, (_, i) => lemma(`p${i}`, { hskLevel: 2 }));
    const a = pickDistractors(target, pool, 'recall', seededRandom(5)).map((l) => l.id);
    const b = pickDistractors(target, pool, 'recall', seededRandom(5)).map((l) => l.id);
    expect(a).toEqual(b);
  });
});

describe('frase con lacuna', () => {
  const ex = (id: string, chinese: string): Example => ({
    id,
    lemmaIds: ['t'],
    chinese,
    pinyin: '',
    translationIt: 'tradotta',
    createdAt: '2026-01-01T00:00:00.000Z',
  });
  const word = lemma('w', { simplified: '喜欢' });

  it('spezza la frase attorno alla parola, anche se compare più volte', () => {
    expect(clozeSegments('我喜欢你', '喜欢')).toEqual(['我', '你']);
    expect(clozeSegments('喜欢就喜欢', '喜欢')).toEqual(['', '就', '']);
    expect(clozeSegments('我爱你', '喜欢')).toBeNull();
  });

  it('usa solo frasi che contengono la parola e le ruota', () => {
    const examples = [ex('1', '我爱你'), ex('2', '我喜欢你'), ex('3', '他喜欢猫')];
    expect(pickClozeExample(examples, word, 0)?.id).toBe('2');
    expect(pickClozeExample(examples, word, 1)?.id).toBe('3');
    expect(pickClozeExample([ex('1', '我爱你')], word)).toBeNull();
  });

  it('senza frase utile ripiega sulla rivelazione', () => {
    const e = buildExercise({
      competency: 'cloze',
      lemma: word,
      pool: [lemma('a')],
      examples: [ex('1', '我爱你')],
      rng: rng(),
    });
    expect(e.kind).toBe('reveal');
    expect(e.cloze).toBeNull();
  });
});

describe('buildExercise', () => {
  const pool = Array.from({ length: 10 }, (_, i) => lemma(`p${i}`, { hskLevel: 2 }));

  it('riconoscimento: rivelazione senza opzioni', () => {
    const e = buildExercise({
      competency: 'recognition',
      lemma: target,
      pool,
      rng: rng(),
    });
    expect(e).toMatchObject({ kind: 'reveal', options: [] });
  });

  it('modalità a scelta: 4 opzioni, una sola giusta, etichetta secondo la modalità', () => {
    // Ascolto (fase 7b): serve un audio importato con fonte e licenza.
    const audio = [
      {
        id: 'a1',
        lemmaId: target.id,
        kind: 'audio' as const,
        mimeType: 'audio/wav',
        name: 'a.wav',
        size: 1,
        blob: new Blob(['x']),
        createdAt: '',
        source: 'mia',
        license: 'own' as const,
      },
    ];
    for (const c of ['recall', 'listening', 'pinyin'] as const) {
      const e = buildExercise({ competency: c, lemma: target, pool, rng: rng(), audio });
      expect(e.kind).toBe('choice');
      expect(e.options).toHaveLength(4);
      expect(e.options.filter((o) => o.correct)).toHaveLength(1);
      const right = e.options.find((o) => o.correct)!;
      expect(right.lemmaId).toBe(target.id);
      expect(right.label).toBe(c === 'pinyin' ? target.pinyin : target.simplified);
      expect(new Set(e.options.map((o) => o.label)).size).toBe(4);
    }
  });

  it('la posizione della risposta giusta cambia con il seme', () => {
    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const e = buildExercise({
        competency: 'recall',
        lemma: target,
        pool,
        rng: seededRandom(seed),
      });
      positions.add(e.options.findIndex((o) => o.correct));
    }
    expect(positions.size).toBeGreaterThan(1);
  });

  it('con un archivio di un solo lemma ripiega sulla rivelazione', () => {
    const e = buildExercise({
      competency: 'recall',
      lemma: target,
      pool: [target],
      rng: rng(),
    });
    expect(e.kind).toBe('reveal');
  });

  it('hashString è stabile', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
});
