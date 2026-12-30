// Test delle Impostazioni: validazione per tipo, ripristino, ricerca e traduzioni di ogni voce.
import { NEW_PER_DAY, REVIEWS_PER_DAY } from './studySettings';
import { PLAYBACK_RATE } from './listening';
import { describe, expect, it } from 'vitest';
import it_ from '../i18n/it.json';
import en from '../i18n/en.json';
import { SETTINGS, SETTINGS_BY_KEY, SETTING_SECTIONS } from './settingsRegistry';
import {
  cleanValue,
  defaultOf,
  isDefault,
  readAll,
  readValue,
  resetSection,
  searchEntries,
} from './settingsValues';

const entry = (k: string) => SETTINGS_BY_KEY.get(k)!;

describe('registro', () => {
  it('ha chiavi uniche e sezioni note', () => {
    expect(new Set(SETTINGS.map((e) => e.k)).size).toBe(SETTINGS.length);
    for (const e of SETTINGS) expect(SETTING_SECTIONS).toContain(e.s);
  });

  it('ha solo voci con un effetto: aggiungerne una chiede di collegarla e di elencarla qui', () => {
    expect(SETTINGS.map((e) => e.k).sort()).toEqual(
      [
        ...['newPerDay', 'revPerDay', 'hskAuto', 'theme', 'zhSize', 'tones', 'motion'],
        ...['mascot', 'mascotMotion'],
        ...['voice', 'rate', 'autoplay', 'sounds', 'swipe', 'prompt'],
        ...['gest.lb', 'gest.lt', 'gest.rb', 'gest.rt'],
      ].sort(),
    );
  });

  it('ogni voce ha etichetta e spiegazione in italiano e in inglese', () => {
    const key = (k: string) => k.replace(/\./g, '_');
    for (const e of SETTINGS) {
      for (const dict of [it_, en] as const) {
        const reg = (
          dict.settings as unknown as { reg: Record<string, { l?: string; h?: string }> }
        ).reg;
        expect(reg[key(e.k)]?.l, `${e.k} etichetta`).toBeTruthy();
        expect(reg[key(e.k)]?.h, `${e.k} spiegazione`).toBeTruthy();
      }
    }
  });
});

describe('validazione per tipo', () => {
  it('numeri: arrotondati e nei limiti; vuoto e non numerico non cambiano nulla', () => {
    expect(cleanValue(entry('newPerDay'), 999)).toBe(500);
    expect(cleanValue(entry('newPerDay'), '7.4')).toBe(7);
    expect(cleanValue(entry('newPerDay'), '')).toBeUndefined();
    expect(cleanValue(entry('newPerDay'), 'abc')).toBeUndefined();
  });

  it('range: passo e limiti', () => {
    expect(cleanValue(entry('rate'), 0.912)).toBe(0.9);
    expect(cleanValue(entry('rate'), 2)).toBe(1.2);
  });

  it('sel: solo i valori ammessi', () => {
    expect(cleanValue(entry('theme'), 'dark')).toBe('dark');
    expect(cleanValue(entry('theme'), 'blu')).toBeUndefined();
  });

  it('bool: diventa 1 o 0', () => {
    expect(cleanValue(entry('sounds'), true)).toBe(1);
    expect(cleanValue(entry('sounds'), 0)).toBe(0);
  });

  it('testi: restano com’erano', () => {
    expect(cleanValue(entry('prompt'), 'testo')).toBe('testo');
  });

  it('valore sbagliato: si legge il consigliato, senza sovrascrivere', () => {
    expect(readValue(entry('theme'), 'boh')).toBe('auto');
    expect(readValue(entry('theme'), undefined)).toBe('auto');
  });
});

describe('ripristino', () => {
  const changed = { ...readAll({}), theme: 'dark', rate: 0.7 };

  it('ripristina solo la sezione indicata', () => {
    const back = resetSection(changed, 'asp');
    expect(back.theme).toBe('auto');
    expect(back.rate).toBe(0.7);
  });

  it('senza sezione ripristina tutto', () => {
    expect(resetSection(changed).rate).toBe(1);
  });

  it('isDefault confronta con il consigliato', () => {
    expect(isDefault(entry('revPerDay'), 100)).toBe(true);
    expect(isDefault(entry('revPerDay'), 4)).toBe(false);
    expect(defaultOf(entry('revPerDay'))).toBe(100);
  });
});

describe('ricerca', () => {
  const label = (e: { k: string }) =>
    (it_.settings as unknown as { reg: Record<string, { l: string }> }).reg[
      e.k.replace(/\./g, '_')
    ].l;
  const help = (e: { k: string }) =>
    (it_.settings as unknown as { reg: Record<string, { h: string }> }).reg[
      e.k.replace(/\./g, '_')
    ].h;

  it('una stringa vuota mostra tutto', () => {
    expect(searchEntries('  ', label, help)).toHaveLength(SETTINGS.length);
  });

  it('trova per etichetta, senza maiuscole e accenti', () => {
    const found = searchEntries('SUONI', label, help).map((e) => e.k);
    expect(found).toContain('sounds');
  });

  it('trova anche nella spiegazione', () => {
    expect(searchEntries('transizioni', label, help).map((e) => e.k)).toContain('motion');
  });
});

describe('limiti condivisi con il registro', () => {
  it('nuovi lemmi al giorno e velocità audio coincidono con le costanti della nuova app', () => {
    const np = SETTINGS_BY_KEY.get('newPerDay');
    expect(np).toMatchObject({ min: NEW_PER_DAY.min, max: NEW_PER_DAY.max });
    expect(SETTINGS_BY_KEY.get('revPerDay')).toMatchObject({
      min: REVIEWS_PER_DAY.min,
      max: REVIEWS_PER_DAY.max,
      def: REVIEWS_PER_DAY.default,
    });
    const rate = SETTINGS_BY_KEY.get('rate');
    expect(rate).toMatchObject({ min: PLAYBACK_RATE.min, max: PLAYBACK_RATE.max });
  });
});
