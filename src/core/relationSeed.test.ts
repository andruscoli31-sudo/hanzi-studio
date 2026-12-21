// Test della pianificazione dell'importazione delle relazioni di base: parole mancanti, doppioni, direzione.
import { describe, expect, it } from 'vitest';
import { planSeedImport } from './relationSeed';

const lemmas = [
  { id: 'a', simplified: '大' },
  { id: 'b', simplified: '小' },
  { id: 'c', simplified: '学' },
  { id: 'd', simplified: '学生' },
];

describe('planSeedImport', () => {
  it('crea le coppie presenti e conta quelle con parole mancanti', () => {
    const plan = planSeedImport(
      [
        { from: '大', to: '小', kind: 'antonym' },
        { from: '大', to: '猫', kind: 'antonym' },
      ],
      lemmas,
      [],
    );
    expect(plan.toCreate).toEqual([{ fromId: 'a', toId: 'b', kind: 'antonym' }]);
    expect(plan.missing).toBe(1);
  });

  it('riconosce i doppioni nella direzione inversa per i tipi simmetrici, non per il derivato', () => {
    const existing = [{ fromId: 'b', toId: 'a', kind: 'antonym' as const }];
    const sym = planSeedImport(
      [{ from: '大', to: '小', kind: 'antonym' }],
      lemmas,
      existing,
    );
    expect(sym.duplicates).toBe(1);
    expect(sym.toCreate).toEqual([]);

    const derived = planSeedImport(
      [{ from: '学', to: '学生', kind: 'derived' }],
      lemmas,
      [{ fromId: 'd', toId: 'c', kind: 'derived' }],
    );
    expect(derived.duplicates).toBe(0);
    expect(derived.toCreate).toEqual([{ fromId: 'c', toId: 'd', kind: 'derived' }]);
  });

  it('non crea una relazione di una parola con sé stessa', () => {
    const plan = planSeedImport([{ from: '大', to: '大', kind: 'synonym' }], lemmas, []);
    expect(plan.toCreate).toEqual([]);
    expect(plan.missing).toBe(1);
  });
});
