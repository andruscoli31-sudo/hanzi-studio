// Configurazione di react-i18next: italiano (predefinito) e inglese, scelta salvata in localStorage.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import it from './it.json';
import en from './en.json';

export const LANGUAGES = ['it', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANG_STORAGE_KEY = 'hanzi.lang';

export function readStoredLanguage(): Language {
  try {
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    if (v === 'it' || v === 'en') return v;
  } catch {
    /* localStorage non disponibile: si usa il predefinito */
  }
  return 'it';
}

/** Cambia lingua subito (senza ricaricare), la salva e aggiorna l'attributo lang della pagina. */
export async function setLanguage(lang: Language): Promise<void> {
  await i18n.changeLanguage(lang);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* ignorato */
  }
  document.documentElement.lang = lang;
}

void i18n.use(initReactI18next).init({
  resources: { it: { translation: it }, en: { translation: en } },
  lng: readStoredLanguage(),
  fallbackLng: 'it',
  interpolation: { escapeValue: false },
});
document.documentElement.lang = i18n.language;

export default i18n;
