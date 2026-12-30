// Test del formato dei valori delle Impostazioni: percentuali, unità, interruttori.
import { describe, expect, it } from 'vitest';
import { SETTINGS_BY_KEY } from './settingsRegistry';
import { formatNumber, formatValue } from './settingsFormat';

const label = (o: string | number) => `opzione ${o}`;

describe('formatNumber', () => {
  it('percentuali senza decimali', () => {
    expect(formatNumber('percent', 0.9)).toBe('90%');
    expect(formatNumber('percent', 0.912)).toBe('91%');
  });
  it('unità', () => {
    expect(formatNumber('px', 90)).toBe('90 px');
  });
  it('velocità con la virgola e il segno ×', () => {
    expect(formatNumber('speed', 1)).toBe('1,0×');
    expect(formatNumber('speed', 0.5)).toBe('0,5×');
  });
  it('senza formato: il numero', () => {
    expect(formatNumber(undefined, 3)).toBe('3');
  });
});

describe('formatValue', () => {
  it('interruttori: sì o no', () => {
    expect(formatValue(SETTINGS_BY_KEY.get('sounds')!, 1, label, 'Sì', 'No')).toBe('Sì');
    expect(formatValue(SETTINGS_BY_KEY.get('sounds')!, 0, label, 'Sì', 'No')).toBe('No');
  });
  it('scelte: l’etichetta della voce', () => {
    expect(formatValue(SETTINGS_BY_KEY.get('theme')!, 'dark', label, 'Sì', 'No')).toBe(
      'opzione dark',
    );
  });
});
