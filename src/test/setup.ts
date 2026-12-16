// Preparazione dei test: IndexedDB simulato e pulizia di localStorage tra un test e l'altro.
import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});
