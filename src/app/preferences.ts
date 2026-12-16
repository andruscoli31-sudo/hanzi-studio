// Preferenze di visualizzazione (pinyin visibile, dimensione dei caratteri) salvate in localStorage.
export type FontSize = 'small' | 'normal' | 'large';
export const FONT_SIZES: FontSize[] = ['small', 'normal', 'large'];
export const PINYIN_KEY = 'hanzi.pinyin';
export const FONT_SIZE_KEY = 'hanzi.fontSize';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignorato */
  }
}

export function readShowPinyin(): boolean {
  return read(PINYIN_KEY) !== 'hidden';
}

export function saveShowPinyin(show: boolean): void {
  write(PINYIN_KEY, show ? 'visible' : 'hidden');
}

export function readFontSize(): FontSize {
  const v = read(FONT_SIZE_KEY);
  return v === 'small' || v === 'large' ? v : 'normal';
}

export function applyFontSize(size: FontSize): void {
  if (size === 'normal') delete document.documentElement.dataset.fontSize;
  else document.documentElement.dataset.fontSize = size;
}

export function saveFontSize(size: FontSize): void {
  write(FONT_SIZE_KEY, size);
  applyFontSize(size);
}
