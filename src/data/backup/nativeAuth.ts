// Accesso dall'APK: Google e il link via email si aprono nel browser del telefono e tornano all'app con l'indirizzo `hanzi://accesso`.
import type { SupabaseClient } from '@supabase/supabase-js';

/** Ponte nativo di Capacitor: lo mette l'APK nella pagina, nel sito non esiste. */
interface Native {
  isNativePlatform?(): boolean;
  Plugins?: {
    App?: {
      addListener(event: 'appUrlOpen', listener: (e: { url: string }) => void): void;
    };
    Browser?: { open(o: { url: string }): Promise<void>; close(): Promise<void> };
  };
}
const native = (): Native | undefined =>
  (globalThis as unknown as { Capacitor?: Native }).Capacitor;

export const APP_REDIRECT = 'hanzi://accesso';
export const insideApk = (): boolean => !!native()?.isNativePlatform?.();
/** Dove tornare dopo l'accesso: alla pagina nel sito, all'app nell'APK. */
export const authRedirect = (page: string): string => (insideApk() ? APP_REDIRECT : page);
export const openOutside = async (url: string): Promise<void> => {
  await native()?.Plugins?.Browser?.open({ url });
};

/** Le due chiavi della sessione portate dal ritorno, se è davvero un ritorno dall'accesso. */
export function tokensFromUrl(
  url: string,
): { access_token: string; refresh_token: string } | null {
  if (!url.startsWith(APP_REDIRECT)) return null;
  const p = new URLSearchParams(url.split('#')[1] ?? '');
  const access_token = p.get('access_token');
  const refresh_token = p.get('refresh_token');
  return access_token && refresh_token ? { access_token, refresh_token } : null;
}

export function listenForReturn(client: SupabaseClient): void {
  if (!insideApk()) return;
  native()?.Plugins?.App?.addListener('appUrlOpen', ({ url }) => {
    const tokens = tokensFromUrl(url);
    if (!tokens) return;
    void client.auth.setSession(tokens);
    void native()
      ?.Plugins?.Browser?.close()
      .catch(() => undefined);
  });
}
