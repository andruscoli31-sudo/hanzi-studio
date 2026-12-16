// Preparazione dei test: IndexedDB simulato e pulizia di localStorage tra un test e l'altro.
import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';

afterEach(() => {
  if (typeof localStorage !== 'undefined') localStorage.clear();
  if (typeof document !== 'undefined')
    document.documentElement.removeAttribute('data-theme');
});
