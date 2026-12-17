// Test della griglia dell'archivio: colonne, limiti dello zoom, pizzico e colore stabile.
import { describe, expect, it } from 'vitest';
import {
  cardTint,
  clampCardRem,
  columnCount,
  pinchCardRem,
  CARD_REM_MAX,
  CARD_REM_MIN,
} from './archiveGrid';

describe('archiveGrid', () => {
  it('conta le colonne a 3 righe', () => {
    expect(columnCount(0)).toBe(0);
    expect(columnCount(1)).toBe(1);
    expect(columnCount(1939)).toBe(647);
  });

  it('lo zoom resta nei limiti', () => {
    expect(clampCardRem(1)).toBe(CARD_REM_MIN);
    expect(clampCardRem(99)).toBe(CARD_REM_MAX);
  });

  it('il pizzico ingrandisce con le dita che si allontanano', () => {
    expect(pinchCardRem(9, 100, 200)).toBe(CARD_REM_MAX);
    expect(pinchCardRem(9, 100, 50)).toBe(CARD_REM_MIN);
    expect(pinchCardRem(9, 100, 110)).toBeCloseTo(9.9);
    expect(pinchCardRem(9, 0, 50)).toBe(9);
  });

  it('lo stesso id ha sempre lo stesso colore', () => {
    expect(cardTint('abc')).toBe(cardTint('abc'));
  });
});
