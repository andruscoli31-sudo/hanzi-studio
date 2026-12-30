// Test dell'aggiunta automatica: ordine della lista e livello di partenza scelto al primo avvio.
import { describe, expect, it } from 'vitest';
import { planAutoAdd } from './hskAuto';
import type { HskEntry, HskIndex } from './hskList';

const entry = (zh: string, level: number) => ({ zh, level }) as HskEntry;
const index = {
  entries: [entry('一', 1), entry('二', 1), entry('三', 2), entry('四', 3)],
} as unknown as HskIndex;
const plan = (startLevel?: number, known: string[] = []) =>
  planAutoAdd(index, new Set(known), 0, 10, 3, startLevel).map((e) => e.zh);

describe('planAutoAdd', () => {
  it('senza scelta parte dal livello 1', () => {
    expect(plan()).toEqual(['一', '二', '三']);
  });
  it('parte dal livello scelto e torna ai più bassi solo quando i suoi sono finiti', () => {
    expect(plan(2)).toEqual(['三', '四', '一']);
    expect(plan(2, ['三', '四'])).toEqual(['一', '二']);
  });
  it('con abbastanza parole nuove non aggiunge nulla', () => {
    expect(planAutoAdd(index, new Set(), 10, 10, 3, 2)).toEqual([]);
  });
});
