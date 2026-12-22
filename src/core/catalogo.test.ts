// Test del catalogo: contenuti veri validi e manifest aggiornato, ogni regola di validazione, chiave delle parole.
// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalogFiles, REAL_CATALOG, TEST_CATALOG } from '../test/catalogo';
import {
  buildManifest,
  CATALOG_SCHEMA,
  formatIssue,
  manifestText,
  parseCatalogPath,
  readCatalogItems,
  validateCatalog,
  wordKey,
} from './catalogo';
import type { CatalogFile } from './catalogo';
import { INITIAL_GRAMMAR_IDS } from './grammar';
import { parseHsk30 } from './hskList';
import { sha256Hex } from './sha256';

const hsk = parseHsk30(readFileSync('src/data/hsk30/hsk30.js', 'utf-8'));
const source = {
  kind: 'ai',
  author: 'Prova',
  license: 'Tutti i diritti riservati',
  review: 'toVerify',
  reference: null,
};
type Item = Record<string, unknown>;
const file = (type: string, level: number, items: Item[], nn = '01'): CatalogFile => ({
  path: `${type}/${type}-hsk${level}-${nn}.json`,
  text: JSON.stringify({ schema: CATALOG_SCHEMA, type, level, items }),
});
const lemma = (over: Item = {}): Item => ({
  id: 'lem-prova-1',
  source,
  simplified: '朋友',
  pinyin: 'péngyou',
  meaningsIt: ['amico'],
  partOfSpeech: 'noun',
  ...over,
});
const phrase = (over: Item = {}): Item => ({
  id: 'fra-prova-1',
  source,
  zh: '他是朋友。',
  pinyin: 'Tā shì péngyou.',
  it: 'È un amico.',
  words: ['朋友'],
  grammarIds: [],
  ...over,
});
const dialogue = (over: Item = {}): Item => ({
  id: 'dia-prova-1',
  source,
  title: { zh: '你好', pinyin: 'Nǐ hǎo', it: 'Ciao' },
  scenario: { it: 'Un saluto.' },
  turns: [
    { speaker: 'A', zh: '你好！', pinyin: 'Nǐ hǎo!', it: 'Ciao!' },
    { speaker: 'B', zh: '你好！', pinyin: 'Nǐ hǎo!', it: 'Ciao!' },
  ],
  words: [],
  grammarIds: [],
  ...over,
});
/** Errori come «campo: messaggio». */
const errors = (...files: CatalogFile[]) =>
  validateCatalog(files, hsk)
    .filter((i) => i.severity === 'error')
    .map((i) => `${i.field}: ${i.message}`);
const without = (item: Item, key: string): Item => {
  const rest = { ...item };
  delete rest[key];
  return rest;
};

describe('contenuti del catalogo', () => {
  it.each([REAL_CATALOG, TEST_CATALOG])(
    '%s: nessun errore e manifest aggiornato',
    async (dir) => {
      const files = catalogFiles(dir);
      const found = validateCatalog(files, hsk).filter((i) => i.severity === 'error');
      expect(found.map(formatIssue)).toEqual([]);
      expect(readFileSync(`${dir}/manifest.json`, 'utf-8')).toBe(
        manifestText(await buildManifest(files, sha256Hex)),
      );
    },
  );

  it('le 12 schede iniziali ci sono tutte, con lo stesso id', () => {
    const ids = catalogFiles(REAL_CATALOG)
      .filter((f) => f.path.startsWith('grammatica/'))
      .flatMap((f) => readCatalogItems('grammatica', f.text).map((c) => c.id));
    expect(ids).toEqual(expect.arrayContaining([...INITIAL_GRAMMAR_IDS]));
  });
});

describe('validazione', () => {
  it('accetta voci corrette', () => {
    expect(
      errors(
        file('lemmi', 1, [lemma()]),
        file('frasi', 1, [phrase()]),
        file('dialoghi', 1, [dialogue()]),
      ),
    ).toEqual([]);
  });

  it('nome del file e busta', () => {
    expect(errors({ ...file('lemmi', 1, []), path: 'lemmi/parole.json' })[0]).toMatch(
      /^nome/,
    );
    expect(
      errors({ ...file('lemmi', 1, []), path: 'lemmi/lemmi-hsk8-01.json' }),
    ).toHaveLength(1);
    expect(
      errors({ ...file('lemmi', 2, []), path: 'lemmi/lemmi-hsk1-01.json' })[0],
    ).toMatch(/^level: deve essere 1/);
    expect(errors({ path: 'lemmi/lemmi-hsk1-01.json', text: '{' })[0]).toMatch(/JSON/);
    expect(errors({ path: 'lemmi/lemmi-hsk1-01.json', text: '[]' })[0]).toMatch(/busta/);
    const f = file('lemmi', 1, []);
    expect(errors({ ...f, text: `\uFEFF${f.text}` })[0]).toMatch(/BOM/);
    expect(errors({ ...f, text: f.text.replace('@1', '@2') })[0]).toMatch(/^schema/);
    const many = Array.from({ length: 301 }, (_, i) => phrase({ id: `fra-prova-${i}` }));
    expect(errors(file('frasi', 1, many))[0]).toMatch(/al massimo 300/);
  });

  it('campi obbligatori, sconosciuti e di tipo sbagliato, con file, id e campo nel messaggio', () => {
    for (const key of ['source', 'simplified', 'pinyin', 'meaningsIt', 'partOfSpeech'])
      expect(errors(file('lemmi', 1, [without(lemma(), key)]))[0], key).toMatch(
        new RegExp(`^${key}: campo obbligatorio mancante`),
      );
    expect(errors(file('lemmi', 1, [lemma({ meaningIt: 'x' })]))[0]).toMatch(
      /non previsto/,
    );
    expect(errors(file('lemmi', 1, [lemma({ partOfSpeech: 'nome' })]))[0]).toMatch(
      /non ammesso/,
    );
    expect(
      errors(file('lemmi', 1, [lemma({ source: { ...source, review: 'ok' } })]))[0],
    ).toMatch(/^source.review/);
    const [issue] = validateCatalog([file('lemmi', 1, [lemma({ meaningsIt: [] })])], hsk);
    expect(formatIssue(issue)).toBe(
      'lemmi/lemmi-hsk1-01.json · lem-prova-1 · meaningsIt: servono almeno 1 elementi',
    );
  });

  it('id: forma, prefisso, unicità in tutto il catalogo', () => {
    for (const id of ['lem-Prova', 'fra-1', 'lem_1', 'lem-', 'lem-è'])
      expect(errors(file('lemmi', 1, [lemma({ id })]))[0], id).toMatch(
        /^id: deve iniziare/,
      );
    expect(
      errors(
        file('lemmi', 1, [lemma()]),
        file('lemmi', 1, [lemma({ simplified: '学生', pinyin: 'xuésheng' })], '02'),
      ),
    ).toEqual(['id: id già usato in lemmi/lemmi-hsk1-01.json']);
  });

  it('pinyin: assente, non valido, con i numeri, senza toni', () => {
    const pinyin = (p: string) => errors(file('frasi', 1, [phrase({ pinyin: p })]))[0];
    expect(pinyin('')).toMatch(/^pinyin/);
    expect(pinyin('Tā shì pxngyou.')).toMatch(/non valido/);
    expect(pinyin('他是朋友')).toMatch(/non valido/);
    expect(pinyin('Ta1 shi4 peng2you5.')).toMatch(/non con i numeri/);
    expect(pinyin('Ta shi pengyou.')).toMatch(/mancano i toni/);
    // Una particella sola non ha tono.
    expect(errors(file('lemmi', 1, [lemma({ simplified: '了', pinyin: 'le' })]))).toEqual(
      [],
    );
  });

  it('riferimenti: struttura inesistente è un errore, parola senza lemma solo un avviso', () => {
    expect(errors(file('frasi', 1, [phrase({ grammarIds: ['gram-x'] })]))).toEqual([
      'grammarIds[0]: struttura inesistente: «gram-x»',
    ]);
    const issues = validateCatalog([file('frasi', 1, [phrase()])], hsk);
    expect(issues.map((i) => [i.severity, i.field])).toEqual([['warning', 'words[0]']]);
  });

  it('lemmi: livello della lista HSK e doppioni', () => {
    expect(errors(file('lemmi', 2, [lemma()]))[0]).toMatch(
      /è di livello 1, il file è di livello 2/,
    );
    expect(
      errors(file('lemmi', 1, [lemma({ simplified: '茶叶蛋', pinyin: 'cháyèdàn' })])),
    ).toEqual([]);
    const twin = lemma({ id: 'lem-prova-2', pinyin: 'péng you' });
    expect(errors(file('lemmi', 1, [lemma(), twin]))[0]).toMatch(/duplicato/);
    // Una voce ritirata si può sostituire con una nuova.
    expect(errors(file('lemmi', 1, [lemma({ retired: true }), twin]))).toEqual([]);
  });

  it('domande: la risposta deve essere tra le opzioni', () => {
    const q = { q: 'Chi parla?', options: ['A', 'B'], answer: 'C', why: 'Perché.' };
    expect(errors(file('dialoghi', 1, [dialogue({ questions: [q] })]))).toEqual([
      'questions[0].answer: «C» non è tra le opzioni',
    ]);
  });

  it('testi: NFC, niente HTML né Markdown', () => {
    const it = (s: string) => errors(file('frasi', 1, [phrase({ it: s })]))[0];
    expect(it('Perche\u0301')).toMatch(/NFC/);
    for (const s of ['<b>ciao</b>', '**ciao**', '`ciao`', '[ciao](x)', 'a &amp; b'])
      expect(it(s), s).toMatch(/HTML/);
    expect(it('2 < 3, «ciao» - bene')).toBeUndefined();
  });

  it('percorsi', () => {
    expect(parseCatalogPath('testi/testi-hsk7-12.json')).toEqual({
      type: 'testi',
      level: 7,
    });
    expect(parseCatalogPath('testi/frasi-hsk1-01.json')).toBeNull();
  });
});

describe('chiave di una parola', () => {
  it('ignora spazi e maiuscole della lista HSK, non i toni', () => {
    expect(wordKey('朋友', 'péng you')).toBe(wordKey('朋友', 'péngyou'));
    expect(wordKey('水', 'Shuǐ')).toBe(wordKey('水', 'shuǐ'));
    expect(wordKey('得', 'děi')).not.toBe(wordKey('得', 'dé'));
  });
});
