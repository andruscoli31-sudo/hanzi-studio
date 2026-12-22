// Preparazione dei test: IndexedDB simulato e pulizia di localStorage tra un test e l'altro.
import 'fake-indexeddb/auto';
import { existsSync, readFileSync } from 'node:fs';
import { afterEach } from 'vitest';

// Il catalogo dei test è quello sintetico: i contenuti veri possono crescere senza cambiare i risultati.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (!url.startsWith('/catalogo/')) return realFetch(input, init);
  const file = `src/test/fixtures${url.split('?')[0]}`;
  return existsSync(file)
    ? new Response(readFileSync(file, 'utf-8'))
    : new Response('', { status: 404 });
};

afterEach(() => {
  if (typeof localStorage !== 'undefined') localStorage.clear();
  if (typeof document !== 'undefined')
    document.documentElement.removeAttribute('data-theme');
});
