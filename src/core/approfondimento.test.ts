// Test degli esiti per competenza usati dal grafico di ritenzione in Statistiche.
import { describe, expect, it } from 'vitest';
import { accuracyByCompetency } from './approfondimento';

describe('accuracyByCompetency', () => {
  it('conta Bene e Facile come corrette, nell ordine delle competenze', () => {
    const rows = accuracyByCompetency([
      { competency: 'recall', rating: 3 },
      { competency: 'recognition', rating: 1 },
      { competency: 'recognition', rating: 4 },
      { competency: 'recognition', rating: 2 },
    ]);
    expect(rows).toEqual([
      { competency: 'recognition', total: 3, good: 1, percent: 33 },
      { competency: 'recall', total: 1, good: 1, percent: 100 },
    ]);
  });

  it('senza risposte non ci sono righe', () => {
    expect(accuracyByCompetency([])).toEqual([]);
  });
});
