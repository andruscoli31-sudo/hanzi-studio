// Test dei dati di Approfondimento: esiti per competenza e altezze delle barre.
import { describe, expect, it } from 'vitest';
import { outcomesByCompetency, barHeights } from './approfondimento';

describe('outcomesByCompetency', () => {
  it('Difficile conta nella ritenzione e non nella qualità, nell ordine delle competenze', () => {
    const rows = outcomesByCompetency([
      { competency: 'recall', rating: 3 },
      { competency: 'recognition', rating: 1 },
      { competency: 'recognition', rating: 4 },
      { competency: 'recognition', rating: 2 },
    ]);
    expect(rows).toEqual([
      { competency: 'recognition', total: 3, retention: 67, quality: 33 },
      { competency: 'recall', total: 1, retention: 100, quality: 100 },
    ]);
  });

  it('senza risposte non ci sono righe', () => {
    expect(outcomesByCompetency([])).toEqual([]);
  });
});

describe('barHeights', () => {
  it('scala al massimo e lascia visibile ogni valore positivo', () => {
    expect(barHeights([0, 1, 4], 40)).toEqual([0, 10, 40]);
    expect(barHeights([0, 0], 40)).toEqual([0, 0]);
  });
});
