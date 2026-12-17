// Test della griglia dell'archivio: righe, colonne, dimensione delle carte e pizzico.
import { describe, expect, it } from 'vitest';
import {
  cardRemForRows,
  clampRows,
  columnCount,
  rowsForPinch,
  ROWS_MAX,
  ROWS_MIN,
} from './archiveGrid';

describe('archiveGrid', () => {
  it('conta le colonne in base alle righe scelte', () => {
    expect(columnCount(0, 3)).toBe(0);
    expect(columnCount(1939, 3)).toBe(647);
    expect(columnCount(1939, 10)).toBe(194);
  });

  it('le righe restano intere e nei limiti', () => {
    expect(clampRows(1)).toBe(ROWS_MIN);
    expect(clampRows(42)).toBe(ROWS_MAX);
    expect(clampRows(3.6)).toBe(4);
  });

  it('meno righe = carte più grandi', () => {
    expect(cardRemForRows(2)).toBeGreaterThan(cardRemForRows(3));
    expect(cardRemForRows(3)).toBeGreaterThan(cardRemForRows(10));
  });

  it('il pizzico in uscita riduce le righe, in entrata le aumenta', () => {
    expect(rowsForPinch(3, 100, 200)).toBe(2);
    expect(rowsForPinch(3, 100, 50)).toBe(6);
    expect(rowsForPinch(3, 0, 50)).toBe(3);
  });
});
