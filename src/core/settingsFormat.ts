// Formato del valore di una voce delle Impostazioni (percentuali, «frasi», «×», «px»), come nella vecchia app. Funzioni pure.
import type { SettingEntry } from './settingsRegistry';

export const FORMATS = [
  'percent',
  'frasi',
  'percentSuffix',
  'su100',
  'immagini',
  'parole',
  'esche',
  'speed',
  'px',
] as const;
export type FormatKind = (typeof FORMATS)[number];

/** Testo del valore numerico nel suo formato. Senza formato, il numero così com'è. */
export function formatNumber(format: string | undefined, value: number): string {
  switch (format) {
    case 'percent':
      return Math.round(value * 100) + '%';
    case 'frasi':
      return value + ' frasi';
    case 'percentSuffix':
      return value + '%';
    case 'su100':
      return value + ' su 100';
    case 'immagini':
      return value + ' immagini';
    case 'parole':
      return value + ' parole';
    case 'esche':
      return value + ' esche';
    case 'speed':
      return value.toFixed(1).replace('.', ',') + '×';
    case 'px':
      return value + ' px';
    default:
      return String(value);
  }
}

/** Testo del valore di una voce: numeri con formato, sì/no per gli interruttori, la scelta per le liste. */
export function formatValue(
  entry: SettingEntry,
  value: unknown,
  label: (option: string | number) => string,
  yes: string,
  no: string,
): string {
  switch (entry.t) {
    case 'num':
    case 'range':
      return formatNumber(entry.f, Number(value));
    case 'bool':
      return value ? yes : no;
    case 'sel':
      return label(value as string | number);
    case 'multi':
    case 'skills':
    case 'order':
      return Array.isArray(value) ? value.map((v) => label(v as string)).join(', ') : '';
    case 'key':
      return keyLabel(String(value));
    case 'face':
    case 'flt':
    case 'cats':
      // Valori strutturati: non hanno un testo breve, la riga mostra il loro controllo.
      return '';
    default:
      return typeof value === 'string' && value === '' ? '' : String(value ?? '');
  }
}

/** Nome leggibile di un tasto (come `keyName` della vecchia app). */
export function keyLabel(key: string): string {
  const names: Record<string, string> = {
    ' ': 'Spazio',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Enter: 'Invio',
  };
  if (names[key]) return names[key];
  return key.length === 1 ? key.toUpperCase() : key;
}
