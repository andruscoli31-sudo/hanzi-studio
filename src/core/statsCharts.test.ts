// Test dei dati dei grafici di Statistiche: ripassi per giorno con esito (ricordate / non ricordate).
import { describe, expect, it } from 'vitest';
import { dailyOutcomes } from './statsCharts';
import { localDayKey } from './stats';

const NOW = new Date(2026, 5, 15, 12, 0, 0); // 15 giugno 2026, ora locale

describe('dailyOutcomes', () => {
  it('conta per giorno locale: Di nuovo = non ricordata, le altre = ricordate, fuori finestra escluse', () => {
    const at = (daysAgo: number, hour = 9) => {
      const d = new Date(NOW);
      d.setDate(d.getDate() - daysAgo);
      d.setHours(hour, 0, 0, 0);
      return d.toISOString();
    };
    const rows = dailyOutcomes(
      [
        { answeredAt: at(0), rating: 1 },
        { answeredAt: at(0, 10), rating: 3 },
        { answeredAt: at(0, 11), rating: 4 },
        { answeredAt: at(2), rating: 2 },
        { answeredAt: at(40), rating: 3 }, // fuori dai 14 giorni
      ],
      NOW,
      14,
    );
    expect(rows).toHaveLength(14);
    const today = rows.at(-1)!;
    expect(today.date).toBe(localDayKey(NOW));
    expect(today).toMatchObject({ remembered: 2, forgotten: 1 });
    expect(rows.at(-3)).toMatchObject({ remembered: 1, forgotten: 0 });
    expect(rows.reduce((n, r) => n + r.remembered + r.forgotten, 0)).toBe(4);
  });
});
