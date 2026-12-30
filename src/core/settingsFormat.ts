// Formato del valore di una voce delle Impostazioni (percentuali, «×», «px»). Funzioni pure.
import type { SettingEntry } from './settingsRegistry';

/** Testo del valore numerico nel suo formato. Senza formato, il numero così com'è. */
export function formatNumber(format: string | undefined, value: number): string {
  switch (format) {
    case 'percent':
      return Math.round(value * 100) + '%';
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
    default:
      return typeof value === 'string' && value === '' ? '' : String(value ?? '');
  }
}
