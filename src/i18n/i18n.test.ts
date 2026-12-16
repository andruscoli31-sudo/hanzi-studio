// Test: il cambio lingua è immediato, viene salvato e aggiorna l'attributo lang della pagina.
import { describe, expect, it } from 'vitest';
import i18n, { LANG_STORAGE_KEY, setLanguage } from './index';
import itJson from './it.json';
import enJson from './en.json';

function chiavi(obj: Record<string, unknown>, prefisso = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    k.startsWith('_')
      ? []
      : typeof v === 'object' && v !== null
        ? chiavi(v as Record<string, unknown>, `${prefisso}${k}.`)
        : [`${prefisso}${k}`],
  );
}

describe('lingua', () => {
  it('cambia da italiano a inglese e torna indietro senza ricaricare', async () => {
    await setLanguage('it');
    expect(i18n.t('nav.today')).toBe('Oggi');
    await setLanguage('en');
    expect(i18n.t('nav.today')).toBe('Today');
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    await setLanguage('it');
    expect(i18n.t('nav.today')).toBe('Oggi');
  });

  it('italiano e inglese hanno le stesse chiavi', () => {
    expect(chiavi(enJson as Record<string, unknown>).sort()).toEqual(
      chiavi(itJson as Record<string, unknown>).sort(),
    );
  });
});
