// Test del riconoscitore classico: un tratto disegnato uguale al modello deve risultare corretto, uno diverso no.
import { describe, expect, it } from 'vitest';
import { classicRank, classicVerdict } from './classicRecognizer';
import type { CharStrokes, Point } from './handwriting';

const line = (x0: number, y0: number, x1: number, y1: number): Point[] => {
  const out: Point[] = [];
  for (let i = 0; i <= 20; i++)
    out.push({ x: x0 + ((x1 - x0) * i) / 20, y: y0 + ((y1 - y0) * i) / 20 });
  return out;
};

const horizontalThenVertical: CharStrokes = {
  char: '十',
  medians: [line(0, 500, 1000, 500), line(500, 0, 500, 1000)],
};
const single: CharStrokes = { char: '一', medians: [line(0, 500, 1000, 500)] };
const pool = [horizontalThenVertical, single];

describe('riconoscitore classico', () => {
  it('riconosce il carattere disegnato uguale al modello, anche in un’altra scala', () => {
    const drawn = [line(100, 200, 300, 200), line(200, 100, 200, 300)].map((s) =>
      s.map((p) => ({ x: p.x * 0.5 + 40, y: p.y * 0.5 + 40 })),
    );
    const r = classicRank(drawn, pool, '十');
    expect(r.rank).toBe(0);
    expect(classicVerdict(r)).toBe('ok');
  });

  it('non dà corretto un carattere con tratti diversi dal modello', () => {
    const zigzag: Point[] = [0, 1, 2, 3, 4, 5].map((i) => ({
      x: i * 200,
      y: i % 2 ? 0 : 1000,
    }));
    const drawn = [zigzag, zigzag.map((p) => ({ x: p.x, y: 1000 - p.y }))];
    const r = classicRank(drawn, pool, '十');
    expect(classicVerdict(r)).not.toBe('ok');
  });

  it('nessun tratto: nessun candidato', () => {
    expect(classicRank([], pool, '十').ranked).toHaveLength(0);
  });

  it('legge i tratti obliqui nel verso giusto (asse y dei dati rovesciato come nella vecchia app)', () => {
    const slash: CharStrokes = { char: '丿', medians: [line(0, 0, 1000, 1000)] };
    const backslash: CharStrokes = { char: '丶', medians: [line(0, 1000, 1000, 0)] };
    // Sullo schermo (y verso il basso) un tratto che sale da sinistra a destra: «/».
    const drawn = [line(0, 1000, 1000, 0)];
    const r = classicRank(drawn, [backslash, slash], '丿');
    expect(r.ranked[0].char).toBe('丿');
    expect(classicVerdict(r)).toBe('ok');
  });
});
