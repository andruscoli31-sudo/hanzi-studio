// Test della classificazione delle chiavi di settings: elenco esatto di ciò che esce, e nessuna chiave usata dal codice dimenticata.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEVICE_SETTINGS,
  PREFERENCE_SETTINGS,
  UNDECIDED_SETTINGS,
  classifySetting,
} from './settingsClassification';
import { storageKeysToLoad } from './settingsStorage';

describe('classificazione delle impostazioni', () => {
  it('le tre classi non si sovrappongono', () => {
    const all = [...PREFERENCE_SETTINGS, ...DEVICE_SETTINGS, ...UNDECIDED_SETTINGS];
    expect(new Set(all).size).toBe(all.length);
  });

  it('escono solo chiavi srs.* e ui.settings.*', () => {
    expect(PREFERENCE_SETTINGS.length).toBeGreaterThan(10);
    for (const k of PREFERENCE_SETTINGS) expect(k).toMatch(/^(srs|ui\.settings)\./);
    expect(PREFERENCE_SETTINGS).toContain('srs.newCardsPerDay');
    expect(PREFERENCE_SETTINGS).toContain('ui.settings.revPerDay');
  });

  it('i dati tecnici del dispositivo non escono mai', () => {
    for (const k of [
      'deviceId',
      'backup.pendingSince',
      'backup.lastAt',
      'backup.safetyCopy',
      'storage.persistRequested',
    ])
      expect(classifySetting(k)).toBe('device');
  });

  it('una chiave sconosciuta non esce, nemmeno con un prefisso noto', () => {
    expect(classifySetting('srs.nuova')).toBe('undecided');
    expect(classifySetting('qualcosa')).toBe('undecided');
  });

  it('ogni chiave usata dal codice è in un elenco', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
      );
    const source = files('src')
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .map((f) => readFileSync(f, 'utf-8'))
      .join('\n');
    const used = new Set([
      ...[...source.matchAll(/\bSETTING_\w+\s*=\s*'([^']+)'/g)].map((m) => m[1]),
      ...[...source.matchAll(/\b[sg]etSetting(?:<[^(]*>)?\(\s*'([^']+)'/g)].map(
        (m) => m[1],
      ),
      ...storageKeysToLoad(),
    ]);
    const listed = new Set<string>([
      ...PREFERENCE_SETTINGS,
      ...DEVICE_SETTINGS,
      ...UNDECIDED_SETTINGS,
    ]);
    expect(used.size).toBeGreaterThan(20);
    expect([...used].filter((k) => !listed.has(k))).toEqual([]);
  });
});
