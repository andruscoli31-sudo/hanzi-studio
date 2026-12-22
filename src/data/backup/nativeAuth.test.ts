// Test dell'accesso dall'APK: indirizzo di ritorno e lettura della sessione.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { APP_REDIRECT, authRedirect, listenForReturn, tokensFromUrl } from './nativeAuth';

afterEach(() => vi.unstubAllGlobals());

describe('accesso dall’APK', () => {
  it('nel sito si torna alla pagina, nell’APK all’app', () => {
    expect(authRedirect('https://x/impostazioni')).toBe('https://x/impostazioni');
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    expect(authRedirect('https://x/impostazioni')).toBe(APP_REDIRECT);
  });

  it('accetta solo un ritorno completo e del proprio indirizzo', () => {
    const hash = '#access_token=a&refresh_token=r&type=bearer';
    expect(tokensFromUrl(APP_REDIRECT + hash)).toEqual({
      access_token: 'a',
      refresh_token: 'r',
    });
    expect(tokensFromUrl(`https://altro.example/${hash}`)).toBeNull();
    expect(tokensFromUrl(`${APP_REDIRECT}#error=access_denied`)).toBeNull();
  });

  it('al ritorno salva la sessione e chiude il browser', () => {
    let back: (e: { url: string }) => void = () => undefined;
    const close = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('Capacitor', {
      isNativePlatform: () => true,
      Plugins: {
        App: { addListener: (_: string, f: typeof back) => (back = f) },
        Browser: { close },
      },
    });
    const setSession = vi.fn();
    listenForReturn({ auth: { setSession } } as unknown as SupabaseClient);
    back({ url: `${APP_REDIRECT}#access_token=a&refresh_token=r` });
    expect(setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
    expect(close).toHaveBeenCalled();
  });
});
