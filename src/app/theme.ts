// Logica del tema (sistema/chiaro/scuro): lettura, salvataggio e applicazione al documento.
export type ThemePreference = 'system' | 'light' | 'dark';
export const THEME_STORAGE_KEY = 'hanzi.theme';

export function readStoredTheme(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    /* localStorage non disponibile */
  }
  return 'system';
}

/** Applica la preferenza: "system" rimuove data-theme e lascia decidere al sistema. */
export function applyTheme(pref: ThemePreference): void {
  const root = document.documentElement;
  if (pref === 'system') delete root.dataset.theme;
  else root.dataset.theme = pref;
  const dark =
    pref === 'dark' ||
    (pref === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#0a0e1f' : '#5a3ce0');
}

/** Salva e applica la scelta dell'utente. */
export function setTheme(pref: ThemePreference): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    /* ignorato */
  }
  applyTheme(pref);
}
