// Test del formato dei valori delle Impostazioni: percentuali, unità, interruttori, tasti.
import { describe, expect, it } from 'vitest';
import { SETTINGS_BY_KEY } from './settingsRegistry';
import { formatNumber, formatValue, keyLabel } from './settingsFormat';

const label = (o: string | number) => `opzione ${o}`;

describe('formatNumber', () => {
  it('percentuali senza decimali', () => {
    expect(formatNumber('percent', 0.9)).toBe('90%');
    expect(formatNumber('percent', 0.912)).toBe('91%');
  });
  it('unità come nella vecchia app', () => {
    expect(formatNumber('frasi', 8)).toBe('8 frasi');
    expect(formatNumber('percentSuffix', 40)).toBe('40%');
    expect(formatNumber('su100', 50)).toBe('50 su 100');
    expect(formatNumber('immagini', 10)).toBe('10 immagini');
    expect(formatNumber('parole', 8)).toBe('8 parole');
    expect(formatNumber('esche', 2)).toBe('2 esche');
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
  it('tasti: il nome leggibile', () => {
    expect(keyLabel(' ')).toBe('Spazio');
    expect(keyLabel('ArrowUp')).toBe('↑');
    expect(keyLabel('z')).toBe('Z');
  });
});
