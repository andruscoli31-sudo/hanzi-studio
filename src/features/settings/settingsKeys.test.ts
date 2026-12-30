// Test: ogni chiave di traduzione usata dalle Impostazioni esiste in italiano e inglese, e nessun testo mostra «[object Object]».
import { describe, expect, it } from 'vitest';
import itJson from '../../i18n/it.json';
import enJson from '../../i18n/en.json';
import { SETTINGS } from '../../core/settingsRegistry';
import { formatValue } from '../../core/settingsFormat';

const SAFE = (k: string) => k.replace(/\./g, '_');

function flatKeys(obj: Record<string, unknown>, prefisso = ''): Set<string> {
  const out = new Set<string>();
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue;
    if (typeof v === 'object' && v !== null) {
      for (const sub of flatKeys(v as Record<string, unknown>, `${prefisso}${k}.`))
        out.add(sub);
    } else {
      out.add(`${prefisso}${k}`);
    }
  }
  return out;
}

/** Tutte le chiavi che il pannello chiede con t(): etichette, aiuti, opzioni. */
function chiaviUsate(): string[] {
  const keys: string[] = [];
  for (const e of SETTINGS) {
    keys.push(`settings.reg.${SAFE(e.k)}.l`, `settings.reg.${SAFE(e.k)}.h`);
    if (e.t === 'sel')
      for (const o of e.o ?? []) keys.push(`settings.opt.${SAFE(e.k)}.${o}`);
  }
  return [...new Set(keys)];
}

describe('chiavi delle Impostazioni', () => {
  it.each([
    ['italiano', itJson],
    ['inglese', enJson],
  ])('esistono tutte in %s', (_nome, json) => {
    const presenti = flatKeys(json as Record<string, unknown>);
    const mancanti = chiaviUsate().filter((k) => !presenti.has(k));
    expect(mancanti).toEqual([]);
  });

  it('il consigliato di ogni voce non mostra [object', () => {
    const etichetta = (o: string | number) => `opt:${o}`;
    for (const e of SETTINGS) {
      const testo = formatValue(e, e.def, etichetta, 'sì', 'no');
      expect(testo, e.k).not.toContain('[object');
    }
  });
});
