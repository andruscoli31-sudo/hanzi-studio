// Test dei filtri a chip della sessione: livello HSK, fascia 7–9, stato; le parole fuori restano fuori.
import { describe, expect, it } from 'vitest';
import { parseHskChip, parseStateChip, scopeStudyData } from './studyScope';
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

describe('scopeStudyData', () => {
  it('senza filtri restituisce i dati interi', () => {
    expect(scopeStudyData(data, { hsk: 'all', state: 'all' })).toBe(data);
  });

  it('filtra per livello HSK e per la fascia 7–9', () => {
    expect(
      scopeStudyData(data, { hsk: 2, state: 'all' }).lemmas.map((l) => l.id),
    ).toEqual(['b']);
    expect(
      scopeStudyData(data, { hsk: 'band', state: 'all' }).lemmas.map((l) => l.id),
    ).toEqual(['c']);
  });

  it('filtra per stato: consolidata, in apprendimento, nuova', () => {
    expect(
      scopeStudyData(data, { hsk: 'all', state: 'known' }).lemmas.map((l) => l.id),
    ).toEqual(['a']);
    expect(
      scopeStudyData(data, { hsk: 'all', state: 'learning' }).lemmas.map((l) => l.id),
    ).toEqual(['b']);
    expect(
      scopeStudyData(data, { hsk: 'all', state: 'new' }).lemmas.map((l) => l.id),
    ).toEqual(['c', 'd']);
  });

  it('gli stati restano solo per le parole rimaste', () => {
    const out = scopeStudyData(data, { hsk: 1, state: 'all' });
    expect(out.states.map((s) => s.lemmaId)).toEqual(['a']);
  });
});

describe('parse dei chip', () => {
  it('valori non validi cadono su «tutti»', () => {
    expect(parseHskChip('3')).toBe(3);
    expect(parseHskChip('12')).toBe('all');
    expect(parseHskChip('band')).toBe('band');
    expect(parseStateChip('known')).toBe('known');
    expect(parseStateChip('x')).toBe('all');
  });
});
