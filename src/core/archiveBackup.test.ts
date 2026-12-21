// Test del formato di backup: checksum stabile, SHA-256 locale uguale a quello del browser, righe orfane.
import { describe, expect, it } from 'vitest';
import {
  BackupFormatError,
  archiveChecksum,
  canonicalJson,
  findOrphans,
  parseArchiveText,
  sealSnapshot,
} from './archiveBackup';
import type { ArchiveSnapshot } from './model';
import { sha256Hex, sha256Local } from './sha256';

const empty = (): ArchiveSnapshot['data'] => ({
  lemmas: [],
  examples: [],
  categories: [],
  tags: [],
  lemmaTags: [],
  mediaAssets: [],
  events: [],
});
const header = {
  format: 'hanzi-studio-archive' as const,
  formatVersion: 2 as const,
  schemaVersion: 12,
  appVersion: '0.8.0',
  exportedAt: '2026-01-01T00:00:00.000Z',
};
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'valido',
    (e: unknown) => (e instanceof BackupFormatError ? e.code : String(e)),
  );

describe('SHA-256', () => {
  it('dà i valori noti e il calcolo locale coincide con Web Crypto a ogni lunghezza di blocco', async () => {
    expect(await sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    for (const n of [0, 1, 54, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const text = '学'.repeat(n) + 'x'.repeat(n % 7);
      expect(sha256Local(new TextEncoder().encode(text))).toBe(await sha256Hex(text));
    }
  });
});

describe('checksum', () => {
  it('non dipende dall’ordine delle chiavi, dall’indentazione o dai campi assenti', () => {
    expect(canonicalJson({ b: [1, { d: 1, c: 'x' }], a: null, z: undefined })).toBe(
      canonicalJson(JSON.parse('{ "a": null, "b": [1, {"c": "x", "d": 1}] }')),
    );
    const date = new Date(0);
    expect(canonicalJson({ date })).toBe(
      canonicalJson(JSON.parse(JSON.stringify({ date }))),
    );
  });

  it('copre tutto: un campo cambiato nell’intestazione o nei dati si vede', async () => {
    const s = await sealSnapshot({ ...header, data: empty() });
    expect(s.checksum).toBe(await archiveChecksum(s));
    const text = JSON.stringify(s, null, 2);
    expect(await code(parseArchiveText(`\uFEFF${text}`, 12))).toBe('valido');
    expect(await code(parseArchiveText(text.replace('0.8.0', '0.8.1'), 12))).toBe(
      'checksum',
    );
    const { checksum: _checksum, ...without } = s;
    void _checksum;
    expect(await code(parseArchiveText(JSON.stringify(without), 12))).toBe(
      'checksumMissing',
    );
  });
});

describe('controlli del file', () => {
  const v1 = (patch: object = {}) =>
    JSON.stringify({
      ...header,
      formatVersion: 1,
      deviceId: 'd',
      data: empty(),
      ...patch,
    });

  it.each([
    ['testo a caso', 'ciao', 'notJson'],
    ['altro JSON', '{"a":1}', 'notArchive'],
    ['null', 'null', 'notArchive'],
    ['formato più recente', v1({ formatVersion: 3, data: 'altro' }), 'formatTooNew'],
    ['schema più recente', v1({ schemaVersion: 13 }), 'schemaTooNew'],
    ['schema non numerico', v1({ schemaVersion: '12' }), 'badHeader'],
    ['senza versione dell’app', v1({ appVersion: undefined }), 'badHeader'],
    ['data non valida', v1({ exportedAt: 'ieri' }), 'badHeader'],
    ['tabella mancante', v1({ data: { ...empty(), events: undefined } }), 'badTable'],
    ['tabella non elenco', v1({ data: { ...empty(), reviews: {} } }), 'badTable'],
    ['riga senza id', v1({ data: { ...empty(), events: [{}] } }), 'badRow'],
    [
      'id doppio',
      v1({ data: { ...empty(), events: [{ id: 'a' }, { id: 'a' }] } }),
      'duplicate',
    ],
    [
      'tag con lo stesso nome',
      v1({
        data: {
          ...empty(),
          tags: [
            { id: 'a', name: 'x' },
            { id: 'b', name: 'x' },
          ],
        },
      }),
      'duplicate',
    ],
    ['formato 1 corretto', v1(), 'valido'],
  ])('%s', async (_name, text, expected) => {
    expect(await code(parseArchiveText(text, 12))).toBe(expected);
  });
});

describe('righe orfane', () => {
  it('trova i riferimenti a righe che non ci sono e ignora quelli che non si possono controllare', () => {
    const data = {
      ...empty(),
      lemmas: [{ id: 'l1', simplified: '书', categoryId: 'c?' }],
      examples: [{ id: 'e1', lemmaIds: ['l1', 'l?'] }],
      lemmaTags: [{ lemmaId: 'l1', tagId: 't?' }],
      srsStates: [{ id: 's1', lemmaId: 'l?' }],
      // Nessuna tabella delle sessioni nel file: `sessionId` non è verificabile.
      reviews: [{ id: 'r1', lemmaId: 'l?', sessionId: 'x' }],
      lemmaRelations: [{ id: 'n1', fromId: 'l1', toId: 'ext:w?' }],
      externalWords: [],
    } as unknown as ArchiveSnapshot['data'];
    expect(findOrphans(data).map((o) => `${o.table}.${o.field}:${o.missing}`)).toEqual([
      'lemmas.categoryId:c?',
      'examples.lemmaIds:l?',
      'lemmaTags.tagId:t?',
      'srsStates.lemmaId:l?',
      'reviews.lemmaId:l?',
      'lemmaRelations.toId:w?',
    ]);
  });
});
