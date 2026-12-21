// Test della mappa libera: ordine, famiglie, disposizione e opacità.
import { describe, expect, it } from 'vitest';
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
