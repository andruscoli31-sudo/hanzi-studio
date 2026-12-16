// Test: il cambio tema viene applicato al documento e ricordato in localStorage.
import { describe, expect, it } from 'vitest';
import { applyTheme, readStoredTheme, setTheme, THEME_STORAGE_KEY } from './theme';

describe('tema', () => {
  it('di default segue il sistema (nessun data-theme)', () => {
    expect(readStoredTheme()).toBe('system');
    applyTheme(readStoredTheme());
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('applica e salva la scelta scura e poi quella chiara', () => {
    setTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(readStoredTheme()).toBe('dark');

    setTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(readStoredTheme()).toBe('light');
  });

  it('tornando a "sistema" cancella la scelta salvata', () => {
    setTheme('dark');
    setTheme('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});
