// Test delle Impostazioni: validazione per tipo, profili, facce, ripristino, ricerca e traduzioni di ogni voce.
import { NEW_PER_DAY } from './studySettings';
import { PLAYBACK_RATE } from './listening';
import { describe, expect, it } from 'vitest';
import it_ from '../i18n/it.json';
import en from '../i18n/en.json';
import { SETTINGS, SETTINGS_BY_KEY, SETTING_SECTIONS } from './settingsRegistry';
import {
  PROFILES,
  applyProfile,
  cleanValue,
  customFrom,
  defaultOf,
  isDefault,
  profileOf,
  readAll,
  readValue,
  resetSection,
  searchEntries,
  setValue,
} from './settingsValues';

const entry = (k: string) => SETTINGS_BY_KEY.get(k)!;

describe('registro', () => {
  it('ha tutte le voci della vecchia app, con chiavi uniche e sezioni note', () => {
    expect(SETTINGS).toHaveLength(63);
    expect(new Set(SETTINGS.map((e) => e.k)).size).toBe(SETTINGS.length);
    for (const e of SETTINGS) expect(SETTING_SECTIONS).toContain(e.s);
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
    expect(cleanValue(entry('ret'), 0.912)).toBe(0.91);
    expect(cleanValue(entry('ret'), 2)).toBe(0.97);
  });

  it('sel: solo i valori ammessi', () => {
    expect(cleanValue(entry('theme'), 'dark')).toBe('dark');
    expect(cleanValue(entry('theme'), 'blu')).toBeUndefined();
  });

  it('bool: diventa 1 o 0', () => {
    expect(cleanValue(entry('sounds'), true)).toBe(1);
    expect(cleanValue(entry('sounds'), 0)).toBe(0);
  });

  it('ordine delle versioni: deve contenere tutte e quattro, una sola volta', () => {
    expect(
      cleanValue(entry('skillOrder'), [
        'pinyin',
        'recognition',
        'production',
        'listening',
      ]),
    ).toEqual(['pinyin', 'recognition', 'production', 'listening']);
    expect(cleanValue(entry('skillOrder'), ['recognition'])).toBeUndefined();
  });

  it('multi: solo valori dell’elenco', () => {
    expect(cleanValue(entry('types'), ['match', 'inventato'])).toEqual(['match']);
  });

  it('facce: il retro accetta tutti i campi, il fronte solo quelli ammessi', () => {
    const f = cleanValue(entry('faces.production'), {
      front: ['snd', 'img'],
      back: ['py', 'note', 'boh'],
    });
    expect(f).toEqual({ front: ['img'], back: ['py', 'note'] });
    expect(cleanValue(entry('faces.production'), 'nope')).toBeUndefined();
  });

  it('tasti e testi: stringhe corte e valide', () => {
    expect(cleanValue(entry('keys.flip'), ' ')).toBe(' ');
    expect(cleanValue(entry('keys.flip'), 'x'.repeat(21))).toBeUndefined();
    expect(cleanValue(entry('prompt'), 'testo')).toBe('testo');
  });

  it('valore sbagliato: si legge il consigliato, senza sovrascrivere', () => {
    expect(readValue(entry('theme'), 'boh')).toBe('auto');
    expect(readValue(entry('theme'), undefined)).toBe('auto');
  });
});

describe('profili', () => {
  it('di default il profilo è «consigliato»', () => {
    expect(profileOf(readAll({}))).toBe('consigliato');
  });

  it('applicare un profilo cambia i sei valori del ripasso', () => {
    const v = applyProfile(readAll({}), 'intensivo');
    expect(v.newPerDay).toBe(20);
    expect(v.revPerDay).toBe(300);
    expect(profileOf(v)).toBe('intensivo');
  });

  it('cambiando un valore del ripasso il profilo diventa personalizzato', () => {
    const { values } = setValue(readAll({}), 'newPerDay', 12);
    expect(profileOf(values)).toBe('custom');
  });

  it('il profilo personalizzato ricorda i valori correnti', () => {
    const { values } = setValue(readAll({}), 'newPerDay', 12);
    const custom = customFrom(values);
    const other = applyProfile(values, 'ripasso');
    expect(other.newPerDay).toBe(0);
    expect(applyProfile(other, 'custom', custom).newPerDay).toBe(12);
  });

  it('i profili hanno valori nei limiti delle voci', () => {
    for (const p of Object.values(PROFILES)) {
      for (const [k, v] of Object.entries(p)) expect(cleanValue(entry(k), v)).toBe(v);
    }
  });
});

describe('ripristino', () => {
  it('ripristina solo la sezione indicata', () => {
    const changed = setValue(
      setValue(readAll({}), 'theme', 'dark').values,
      'choices',
      5,
    ).values;
    const back = resetSection(changed, 'asp');
    expect(back.theme).toBe('auto');
    expect(back.choices).toBe(5);
  });

  it('senza sezione ripristina tutto', () => {
    const changed = setValue(readAll({}), 'choices', 5).values;
    expect(resetSection(changed).choices).toBe(3);
  });

  it('isDefault confronta con il consigliato', () => {
    expect(isDefault(entry('choices'), 3)).toBe(true);
    expect(isDefault(entry('choices'), 4)).toBe(false);
    expect(defaultOf(entry('choices'))).toBe(3);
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
    expect(searchEntries('wikimedia', label, help).map((e) => e.k)).toContain('imgAuto');
  });
});

describe('limiti condivisi con il registro', () => {
  it('nuovi lemmi al giorno e velocità audio coincidono con le costanti della nuova app', () => {
    const np = SETTINGS_BY_KEY.get('newPerDay');
    expect(np).toMatchObject({ min: NEW_PER_DAY.min, max: NEW_PER_DAY.max });
    const rate = SETTINGS_BY_KEY.get('rate');
    expect(rate).toMatchObject({ min: PLAYBACK_RATE.min, max: PLAYBACK_RATE.max });
  });
});
