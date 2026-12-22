// Preferenze comuni con Interactive Hanzi (tema, pinyin, dimensione del testo): Studio le legge all'avvio e le scrive quando cambiano.
import { ascoltaComuni, leggiComuni, scriviComuni } from '../ponte/comuni';
import type { Comuni } from '../ponte/comuni';
import {
  FONT_SIZE_KEY,
  PINYIN_KEY,
  readFontSize,
  readShowPinyin,
  saveFontSize,
  saveShowPinyin,
} from './preferences';
import type { FontSize } from './preferences';
import { readStoredTheme, setTheme, THEME_STORAGE_KEY } from './theme';

const PERCENT: Record<FontSize, number> = { small: 90, normal: 100, large: 115 };
export const sizeOfPercent = (n: number): FontSize =>
  n < 95 ? 'small' : n >= 108 ? 'large' : 'normal';

/** Le due app condividono le preferenze finché l'utente non le separa. */
export const sharingPrefs = (): boolean => leggiComuni()?.insieme !== false;

/** Prima del disegno: porta in Studio le preferenze comuni; se non esistono ancora le crea da quelle di Studio. */
export function adoptCommonPrefs(): void {
  try {
    const common = leggiComuni();
    if (common) {
      if (!common.insieme) return;
      if (common.tema !== readStoredTheme()) setTheme(common.tema);
      if (common.pinyin !== readShowPinyin()) saveShowPinyin(common.pinyin);
      const size = sizeOfPercent(common.testo);
      if (size !== readFontSize()) saveFontSize(size);
      return;
    }
    const chosen = [THEME_STORAGE_KEY, PINYIN_KEY, FONT_SIZE_KEY].some(
      (k) => localStorage.getItem(k) !== null,
    );
    if (chosen) scriviComuni(ownPrefs());
  } catch {
    /* memoria non disponibile: ogni app usa le proprie */
  }
}

const ownPrefs = (): Partial<Comuni> => ({
  tema: readStoredTheme(),
  pinyin: readShowPinyin(),
  testo: PERCENT[readFontSize()],
});

/** Una preferenza cambiata in Studio vale anche in Interactive. */
export function shareTheme(tema: Comuni['tema']): void {
  if (sharingPrefs()) scriviComuni({ tema });
}
export function sharePinyin(pinyin: boolean): void {
  if (sharingPrefs()) scriviComuni({ pinyin });
}
export function shareFontSize(size: FontSize): void {
  if (sharingPrefs()) scriviComuni({ testo: PERCENT[size] });
}

/** Accende o spegne la condivisione. Riaccendendola valgono le preferenze di Studio, dove si sta scegliendo. */
export function setSharingPrefs(insieme: boolean): void {
  scriviComuni(insieme ? { insieme, ...ownPrefs() } : { insieme });
}

/** Interactive, aperta in un'altra finestra, ha cambiato qualcosa. */
export function onCommonPrefs(listener: () => void): () => void {
  return ascoltaComuni(() => {
    adoptCommonPrefs();
    listener();
  });
}
