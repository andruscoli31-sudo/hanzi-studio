// Test: la diagnostica di archiviazione riesce con IndexedDB funzionante e non lascia dati.
import { describe, expect, it } from 'vitest';
import { eseguiDiagnosticaStorage } from './diagnostica';

describe('eseguiDiagnosticaStorage', () => {
  it('restituisce true con IndexedDB disponibile', async () => {
    expect(await eseguiDiagnosticaStorage()).toBe(true);
  });

  it('restituisce false se IndexedDB non è disponibile', async () => {
    const originale = globalThis.indexedDB;
    // @ts-expect-error simulo un browser senza IndexedDB
    globalThis.indexedDB = undefined;
    try {
      expect(await eseguiDiagnosticaStorage()).toBe(false);
    } finally {
      globalThis.indexedDB = originale;
    }
  });
});
