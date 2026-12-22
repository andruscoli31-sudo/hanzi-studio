// Test delle preferenze comuni con Interactive: lettura all'avvio, scrittura, separazione.
import { beforeEach, describe, expect, it } from 'vitest';
import { leggiComuni, scriviComuni } from '../ponte/comuni';
import {
  adoptCommonPrefs,
  setSharingPrefs,
  shareFontSize,
  sharePinyin,
  shareTheme,
  sizeOfPercent,
} from './commonPrefs';
import {
  readFontSize,
  readShowPinyin,
  saveFontSize,
  saveShowPinyin,
} from './preferences';
import { readStoredTheme } from './theme';

describe('preferenze comuni', () => {
  beforeEach(() => localStorage.clear());

  it('chi usava già Studio passa le sue scelte alle preferenze comuni; un’app nuova non scrive niente', () => {
    adoptCommonPrefs();
    expect(leggiComuni()).toBeNull();
    localStorage.setItem('hanzi.theme', 'dark');
    saveFontSize('large');
    adoptCommonPrefs();
    expect(leggiComuni()).toMatchObject({ tema: 'dark', testo: 115, pinyin: true });
  });

  it('Studio riprende ciò che è stato scelto in Interactive', () => {
    scriviComuni({ tema: 'dark', pinyin: false, testo: 90 });
    adoptCommonPrefs();
    expect([readStoredTheme(), readShowPinyin(), readFontSize()]).toEqual([
      'dark',
      false,
      'small',
    ]);
  });

  it('separate, le due app non si toccano più; riunite vale Studio', () => {
    scriviComuni({ tema: 'light' });
    setSharingPrefs(false);
    shareTheme('dark');
    sharePinyin(false);
    shareFontSize('large');
    expect(leggiComuni()).toMatchObject({ tema: 'light', pinyin: true, testo: 100 });
    saveShowPinyin(false);
    adoptCommonPrefs();
    expect(readShowPinyin()).toBe(false);
    setSharingPrefs(true);
    expect(leggiComuni()).toMatchObject({ insieme: true, pinyin: false });
  });

  it('ogni percentuale ha una dimensione di Studio', () => {
    expect([80, 94, 100, 107, 110, 150].map(sizeOfPercent)).toEqual([
      'small',
      'small',
      'normal',
      'normal',
      'large',
      'large',
    ]);
  });
});
