// Test della rete di parole: collegamenti per carattere, componente, pronuncia, campo e categoria.
import { describe, expect, it } from 'vitest';
import type { Lemma } from './model';
import {
  choose,
  MAX_NODES,
  mergeSavedLinks,
  scatterLayout,
  networkOf,
  neighboursOf,
  type ComponentLookup,
  type Neighbour,
  type NetworkItem,
  type NetworkKind,
} from './relations';

function lemma(
  id: string,
  simplified: string,
  pinyin: string,
  numeric: string,
  extra: Partial<Lemma> = {},
): Lemma {
  return {
    id,
    simplified,
    pinyin,
    pinyinNumeric: numeric,
    pinyinPlain: numeric.replace(/[1-5]/g, ''),
    meaningsIt: [],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archived: false,
    ...extra,
  } as Lemma;
}

// Dati finti: 河 e 海 hanno il componente semantico 氵; 可 è il fonetico di 河.
const components: Record<string, { semantic: string | null; phonetic: string | null }> = {
  河: { semantic: '氵', phonetic: '可' },
  海: { semantic: '氵', phonetic: '每' },
  洗: { semantic: '氵', phonetic: '先' },
};
const lookup: ComponentLookup = (ch) => components[ch] ?? null;

const water = lemma('a', '河', 'hé', 'he2');
const sea = lemma('b', '海', 'hǎi', 'hai3');
const washed = lemma('c', '洗', 'xǐ', 'xi3');
const study = lemma('d', '学', 'xué', 'xue2');
const studyWord = lemma('e', '学生', 'xuésheng', 'xuesheng2');
const buy = lemma('f', '买', 'mǎi', 'mai3');
const sell = lemma('g', '卖', 'mài', 'mai4');
const drink = lemma('h', '喝', 'hē', 'he1');

const items: NetworkItem[] = [
  { lemma: water, tagNames: ['campo:acqua', 'geografia'] },
  { lemma: sea, tagNames: ['campo:acqua'] },
  { lemma: washed, tagNames: ['campo:casa'] },
  { lemma: study, tagNames: [] },
  { lemma: studyWord, tagNames: ['campo:scuola'] },
  { lemma: buy, tagNames: ['campo:negozio'] },
  { lemma: sell, tagNames: ['campo:negozio'] },
  { lemma: drink, tagNames: ['geografia'] },
];

function linksOf(kind: string, target: NetworkItem) {
  const group = networkOf(target, items, lookup).find((g) => g.kind === kind);
  return group?.links.map((l) => l.lemma.simplified) ?? [];
}

describe('networkOf', () => {
  it('collega le parole che condividono un carattere', () => {
    expect(linksOf('sameCharacter', items[3]!)).toEqual(['学生']);
    expect(linksOf('sameCharacter', items[4]!)).toEqual(['学']);
  });

  it('collega le parole con lo stesso componente semantico, come 氵 per 河, 海, 洗', () => {
    expect(linksOf('sameSemantic', items[0]!)).toEqual(['海', '洗']);
  });

  it('distingue omofoni (stesso tono) da sillabe uguali con tono diverso', () => {
    expect(linksOf('sameSyllables', items[5]!)).toEqual(['卖']);
    expect(linksOf('sameSyllables', items[6]!)).toEqual(['买']);
    expect(linksOf('homophone', items[7]!)).toEqual([]);
    expect(linksOf('homophone', items[0]!)).toEqual([]);
  });

  it('separa il campo semantico (tag campo:) dagli altri tag', () => {
    expect(linksOf('sameField', items[0]!)).toEqual(['海']);
    expect(linksOf('sameTag', items[0]!)).toEqual(['喝']);
    expect(linksOf('sameTag', items[7]!)).toEqual(['河']);
  });

  it('non collega la parola a se stessa e non crea gruppi vuoti', () => {
    const groups = networkOf(items[0]!, items, lookup);
    for (const g of groups) {
      expect(g.links.length).toBeGreaterThan(0);
      expect(g.links.some((l) => l.lemma.id === water.id)).toBe(false);
    }
  });

  it('collega per categoria quando è la stessa', () => {
    const a = {
      lemma: lemma('x', '猫', 'māo', 'mao1', { categoryId: 'animali' }),
      tagNames: [],
    };
    const b = {
      lemma: lemma('y', '狗', 'gǒu', 'gou3', { categoryId: 'animali' }),
      tagNames: [],
    };
    expect(
      networkOf(a, [a, b], lookup).find((g) => g.kind === 'sameCategory')?.links[0]
        ?.shared,
    ).toEqual(['animali']);
  });
});

describe('neighboursOf', () => {
  const items2: NetworkItem[] = [
    { lemma: water, tagNames: ['campo:acqua', 'geografia'] },
    { lemma: sea, tagNames: ['campo:acqua'] },
    { lemma: washed, tagNames: [] },
    { lemma: drink, tagNames: ['geografia'] },
  ];

  it('raccoglie i tipi di ogni vicino, con il più legato per primo', () => {
    const n = neighboursOf(items2[0]!, items2, lookup);
    expect(n.map((x) => x.lemma.simplified)).toEqual(['海', '喝', '洗']);
    expect(n[0]!.kinds).toEqual(expect.arrayContaining(['sameSemantic', 'sameField']));
    expect(n[2]!.kinds).toEqual(['sameSemantic']);
  });

  it('con un filtro tiene solo i tipi scelti e toglie i vicini senza legami', () => {
    const onlyField = new Set<NetworkKind>(['sameField']);
    const n = neighboursOf(items2[0]!, items2, lookup, onlyField);
    expect(n.map((x) => x.lemma.simplified)).toEqual(['海']);
    expect(n[0]!.kinds).toEqual(['sameField']);
  });

  it('non include la parola stessa', () => {
    expect(
      neighboursOf(items2[0]!, items2, lookup).some((x) => x.lemma.id === water.id),
    ).toBe(false);
  });
});

describe('choose: parole disegnate sulla mappa', () => {
  const n = (id: string, kinds: NetworkKind[]) =>
    ({ lemma: { id } as never, kinds }) as Neighbour;

  it('non disegna più di MAX_NODES e mette per ultimi i tipi ampi', () => {
    const many = Array.from({ length: 40 }, (_, i) => n(`c${i}`, ['sameCategory']));
    const specific = [n('s1', ['sameSemantic']), n('s2', ['homophone'])];
    const out = choose([...many, ...specific], new Set());
    expect(out.length).toBe(MAX_NODES);
    expect(
      out
        .slice(0, 2)
        .map((x) => x.lemma.id)
        .sort(),
    ).toEqual(['s1', 's2']);
  });

  it('con un filtro attivo mostra prima le evidenziate, poi completa con le attenuate', () => {
    const all = [
      n('a', ['sameField']),
      n('b', ['sameSemantic']),
      n('c', ['sameSemantic']),
    ];
    const out = choose(all, new Set<NetworkKind>(['sameField']));
    expect(out[0]!.lemma.id).toBe('a');
    expect(out.map((x) => x.lemma.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('relazioni salvate nella rete', () => {
  const lemma = (id: string) =>
    ({
      id,
      simplified: id,
      pinyin: 'x',
      meaningsIt: [],
      meaningsEn: [],
    }) as unknown as Lemma;

  it('mergeSavedLinks aggiunge i vicini salvati in entrambe le direzioni e somma i tipi', () => {
    const map = new Map([
      ['a', lemma('a')],
      ['b', lemma('b')],
      ['c', lemma('c')],
    ]);
    const computed = [{ lemma: lemma('b'), kinds: ['sameSemantic' as const] }];
    const saved = [
      { id: 's1', fromId: 'c', toId: 'a', kind: 'antonym' as const },
      { id: 's2', fromId: 'a', toId: 'b', kind: 'synonym' as const },
      { id: 's3', fromId: 'b', toId: 'c', kind: 'derived' as const },
    ];
    const out = mergeSavedLinks('a', computed, saved, map);
    const byId = Object.fromEntries(out.map((n) => [n.lemma.id, n.kinds]));
    expect(byId.c).toEqual(['antonym']);
    expect(byId.b).toEqual(['sameSemantic', 'synonym']);
  });

  it('scatterLayout è deterministico, separa i nodi e li tiene fuori dal centro', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `id-${i}`);
    const a = scatterLayout(ids);
    const b = scatterLayout(ids);
    expect([...a.entries()]).toEqual([...b.entries()]);
    const pts = [...a.values()];
    for (const p of pts) {
      expect(Math.hypot(p.x - 50, p.y - 50)).toBeGreaterThanOrEqual(27.9);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
    }
    let closest = Infinity;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        closest = Math.min(
          closest,
          Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.y - pts[j]!.y),
        );
    expect(closest).toBeGreaterThan(10);
  });
});
