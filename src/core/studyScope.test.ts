// Test dei filtri della sessione: più valori per sezione, liste vuote = tutti, parse dell'URL.
import { describe, expect, it } from 'vitest';
import {
  listParam,
  parseHskList,
  parseModeList,
  parseStateList,
  scopeStudyData,
  toggleValue,
} from './studyScope';
import type { Lemma, SrsState } from './model';
import type { StudyData } from './studyQueue';

const lemma = (id: string, hskLevel: number | null): Lemma =>
  ({ id, hskLevel, archived: false }) as unknown as Lemma;
const state = (lemmaId: string, stability: number): SrsState =>
  ({
    id: lemmaId + '-r',
    lemmaId,
    competency: 'recognition',
    stability,
    createdAt: new Date().toISOString(),
    due: new Date().toISOString(),
  }) as unknown as SrsState;

const data = {
  lemmas: [lemma('a', 1), lemma('b', 2), lemma('c', 8), lemma('d', null)],
  states: [state('a', 30), state('b', 1)],
  reviews: [],
  clozeLemmaIds: new Set<string>(),
  audioLemmaIds: new Set<string>(),
} as unknown as StudyData;

const ids = (out: StudyData) => out.lemmas.map((l) => l.id);

describe('scopeStudyData', () => {
  it('senza filtri restituisce i dati interi', () => {
    expect(scopeStudyData(data, { hsk: [], state: [] })).toBe(data);
  });

  it('più livelli insieme', () => {
    expect(ids(scopeStudyData(data, { hsk: [1, 2], state: [] }))).toEqual(['a', 'b']);
  });

  it('livello e fascia 7–9 insieme', () => {
    expect(ids(scopeStudyData(data, { hsk: [2, 'band'], state: [] }))).toEqual([
      'b',
      'c',
    ]);
  });

  it('più stati insieme', () => {
    expect(ids(scopeStudyData(data, { hsk: [], state: ['known', 'new'] }))).toEqual([
      'a',
      'c',
      'd',
    ]);
  });

  it('livello e stato insieme: deve corrispondere a entrambi', () => {
    expect(ids(scopeStudyData(data, { hsk: [1, 2], state: ['learning'] }))).toEqual([
      'b',
    ]);
  });
});

describe('liste dell’URL', () => {
  it('legge più valori e scarta quelli non validi o doppi', () => {
    expect(parseHskList('1,3,3,band,12,x')).toEqual([1, 3, 'band']);
    expect(parseStateList('known,nope,new')).toEqual(['known', 'new']);
    expect(parseModeList('recognition,pinyin,boh')).toEqual(['recognition', 'pinyin']);
    expect(parseHskList(null)).toEqual([]);
  });

  it('scrive la lista e toglie il valore che si deseleziona', () => {
    expect(listParam([1, 2])).toBe('1,2');
    expect(listParam([])).toBeNull();
    expect(toggleValue([1, 2], 1)).toEqual([2]);
    expect(toggleValue([2], 3)).toEqual([2, 3]);
  });
});
