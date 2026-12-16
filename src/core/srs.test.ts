// Test del calcolo SRS con orologio fisso: i quattro voti, la separazione per competenza e la ripetibilità.
import { describe, expect, it } from 'vitest';
import { COMPETENCIES } from './model';
import type { Rating, SrsState } from './model';
import { SRS_PARAMS_VERSION, intervalDays, scheduleReview } from './srs';

const T0 = new Date('2026-03-01T10:00:00.000Z');
const days = (n: number) => new Date(T0.getTime() + n * 86_400_000);
let n = 0;
const ctx = (competency: (typeof COMPETENCIES)[number] = 'recognition') => ({
  lemmaId: 'l1',
  competency,
  newId: () => `id-${++n}`,
});

/** Porta uno stato a "in ripasso" con due risposte Good a distanza di giorni. */
function matured(): SrsState {
  let s = scheduleReview(null, ctx(), 4, T0); // Easy: subito in ripasso
  s = scheduleReview(s, ctx(), 3, new Date(s.due));
  return s;
}

describe('scheduleReview', () => {
  it('la prima risposta crea lo stato con versione dei parametri e date', () => {
    const s = scheduleReview(null, ctx('cloze'), 3, T0);
    expect(s).toMatchObject({
      lemmaId: 'l1',
      competency: 'cloze',
      reps: 1,
      paramsVersion: SRS_PARAMS_VERSION,
      createdAt: T0.toISOString(),
      updatedAt: T0.toISOString(),
      lastReview: T0.toISOString(),
    });
    expect(s.id).toMatch(/^id-/);
    expect(new Date(s.due).getTime()).toBeGreaterThan(T0.getTime());
  });

  it('Easy allunga l’intervallo più di Good, Hard e Again (carta nuova)', () => {
    const due = ([1, 2, 3, 4] as Rating[]).map((r) =>
      new Date(scheduleReview(null, ctx(), r, T0).due).getTime(),
    );
    expect(due[3]).toBeGreaterThan(due[2]);
    expect(due[2]).toBeGreaterThanOrEqual(due[1]);
    expect(due[1]).toBeGreaterThan(due[0]);
    expect(intervalDays(scheduleReview(null, ctx(), 4, T0))).toBeGreaterThanOrEqual(1);
  });

  it('Again riduce la stabilità e conta una dimenticanza; Easy la aumenta', () => {
    const base = matured();
    const at = new Date(base.due);
    const again = scheduleReview(base, ctx(), 1, at);
    const easy = scheduleReview(base, ctx(), 4, at);
    expect(again.stability).toBeLessThan(base.stability);
    expect(again.lapses).toBe(base.lapses + 1);
    expect(easy.stability).toBeGreaterThan(base.stability);
    expect(intervalDays(easy)).toBeGreaterThan(intervalDays(base));
    expect(intervalDays(again)).toBeLessThan(intervalDays(base));
  });

  it('mantiene id e data di creazione dello stato esistente', () => {
    const first = scheduleReview(null, ctx(), 3, T0);
    const second = scheduleReview(first, ctx(), 3, new Date(first.due));
    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.reps).toBe(2);
  });

  it('è ripetibile: stesso stato, voto e orologio danno lo stesso risultato', () => {
    const base = matured();
    const at = days(40);
    expect(scheduleReview(base, ctx(), 3, at)).toEqual(
      scheduleReview(base, ctx(), 3, at),
    );
  });

  it('non modifica lo stato di partenza', () => {
    const base = matured();
    const copy = structuredClone(base);
    scheduleReview(base, ctx(), 1, days(30));
    expect(base).toEqual(copy);
  });

  it('le competenze hanno stati indipendenti per lo stesso lemma', () => {
    const rec = scheduleReview(null, ctx('recognition'), 4, T0);
    const listening = scheduleReview(null, ctx('listening'), 1, T0);
    expect(rec.competency).not.toBe(listening.competency);
    expect(rec.stability).toBeGreaterThan(listening.stability);
    expect(rec.id).not.toBe(listening.id);
  });
});
