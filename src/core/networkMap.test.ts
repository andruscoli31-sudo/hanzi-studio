// Test della mappa libera: ordine, famiglie, disposizione e opacità.
import { describe, expect, it } from 'vitest';
import { buildMapNodes } from './networkMap';
import {
  FAMILIES,
  hash01,
  inFamily,
  opacityAt,
  orderNodes,
  worldLayout,
  type MapNode,
} from './networkMap';

const node = (id: string, over: Partial<MapNode> = {}): MapNode => ({
  id,
  simplified: id,
  pinyin: 'x',
  meaning: '',
  inArchive: true,
  hskLevel: null,
  kinds: [],
  ...over,
});

describe('orderNodes', () => {
  it('l’archivio viene sempre prima delle parole esterne', () => {
    const out = orderNodes(
      [
        node('e', { inArchive: false, kinds: ['synonym'] }),
        node('a', { kinds: ['sameTag'] }),
      ],
      'semantic',
      new Map(),
    );
    expect(out.map((n) => n.id)).toEqual(['a', 'e']);
  });

  it('per vicinanza semantica conta il peso dei tipi e i vicini salvati in comune', () => {
    const out = orderNodes(
      [
        node('debole', { kinds: ['sameCategory'] }),
        node('forte', { kinds: ['synonym'] }),
        node('comune', { kinds: ['sameTag'] }),
      ],
      'semantic',
      new Map([['comune', 3]]),
    );
    expect(out[0]!.id).toBe('forte');
    expect(out[1]!.id).toBe('comune');
  });

  it('per livello HSK (senza livello in fondo) e in ordine alfabetico', () => {
    const nodes = [
      node('b', { hskLevel: 3 }),
      node('a', { hskLevel: null }),
      node('c', { hskLevel: 1 }),
    ];
    expect(orderNodes(nodes, 'hsk', new Map()).map((n) => n.id)).toEqual(['c', 'b', 'a']);
    expect(orderNodes(nodes, 'alpha', new Map()).map((n) => n.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});

describe('famiglie', () => {
  it('la famiglia «significato» include sinonimi e campo, non la forma', () => {
    expect(FAMILIES.significato).toContain('synonym');
    expect(inFamily(node('x', { kinds: ['sameField'] }), 'significato')).toBe(true);
    expect(inFamily(node('x', { kinds: ['sameCharacter'] }), 'significato')).toBe(false);
  });
});

describe('disposizione e opacità', () => {
  it('è deterministica e tiene le parole più vicine nella corona interna', () => {
    const ordered = Array.from({ length: 40 }, (_, i) => ({
      id: `p${i}`,
      kind: 'synonym' as const,
    }));
    const a = worldLayout(ordered);
    const b = worldLayout(ordered);
    expect([...a.entries()]).toEqual([...b.entries()]);
    const inner = Math.hypot(a.get('p0')!.x, a.get('p0')!.y);
    const outer = Math.hypot(a.get('p39')!.x, a.get('p39')!.y);
    expect(inner).toBeLessThan(outer);
    expect(hash01('x')).toBe(hash01('x'));
  });

  it('l’opacità cala con la distanza dalla vista, senza scendere sotto il minimo', () => {
    expect(opacityAt(0, 300)).toBe(1);
    expect(opacityAt(150, 300)).toBeLessThan(1);
    expect(opacityAt(10_000, 300)).toBeCloseTo(0.22);
  });
});

describe('buildMapNodes', () => {
  const lemma = (id: string, simplified: string) =>
    ({
      id,
      simplified,
      pinyin: 'pīnyīn',
      meaningsIt: [simplified],
      meaningsEn: [],
      hskLevel: 1,
      archived: false,
    }) as unknown as import('./model').Lemma;
  const rel = (id: string, fromId: string, toId: string, kind: 'synonym' | 'hypernym') =>
    ({
      id,
      fromId,
      toId,
      kind,
      source: 'test',
      createdAt: '',
      archived: false,
    }) as import('./model').LemmaRelation;
  const ext = (id: string, simplified: string, savedLemmaId?: string) =>
    ({
      id,
      simplified,
      pinyin: 'wài',
      gloss: 'fonte',
      hskLevel: null,
      source: 's',
      createdAt: '',
      archived: false,
      savedLemmaId,
    }) as import('./model').ExternalWord;

  it('unisce i tipi calcolati e salvati della stessa parola e include le esterne', () => {
    const cat = lemma('C', '猫');
    const dog = lemma('D', '狗');
    const { nodes, relationsByKey } = buildMapNodes({
      centreId: 'C',
      computed: [{ lemma: dog, kinds: ['sameField'] }],
      lemmaById: new Map([
        ['C', cat],
        ['D', dog],
      ]),
      saved: [rel('r1', 'D', 'C', 'synonym'), rel('r2', 'C', 'ext:E1', 'hypernym')],
      externals: [ext('E1', '宠物')],
    });
    const d = nodes.find((n) => n.id === 'D')!;
    expect(d.kinds.sort()).toEqual(['sameField', 'synonym']);
    const e = nodes.find((n) => n.id === 'ext:E1')!;
    expect(e.inArchive).toBe(false);
    expect(e.kinds).toEqual(['hypernym']);
    expect(relationsByKey.get('ext:E1')?.map((r) => r.id)).toEqual(['r2']);
  });

  it('una esterna già salvata diventa il suo lemma', () => {
    const saved = lemma('L9', '宠物');
    const { nodes } = buildMapNodes({
      centreId: 'C',
      computed: [],
      lemmaById: new Map([
        ['C', lemma('C', '猫')],
        ['L9', saved],
      ]),
      saved: [rel('r3', 'C', 'ext:E2', 'synonym')],
      externals: [ext('E2', '宠物', 'L9')],
    });
    expect(nodes).toHaveLength(1);
    expect(nodes[0]!.id).toBe('L9');
    expect(nodes[0]!.inArchive).toBe(true);
  });
});
