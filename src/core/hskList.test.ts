// Test della lista HSK 3.0: conteggi per livello, integrità del file (SHA-256), parser, indice e assegnazione ai lemmi.
// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  assignHsk,
  assignHskToLemmas,
  buildHskIndex,
  countByLevel,
  listPinyin,
  parseHsk30,
} from './hskList';
import type { HskEntry } from './hskList';
import { parsePinyin } from './pinyin';
import type { Lemma } from './model';

const dir = new URL('../data/hsk30/', import.meta.url);
const source = readFileSync(new URL('hsk30.js', dir), 'utf8');
const entries = parseHsk30(source);

const lemma = (simplified: string, over: Partial<Lemma> = {}): Lemma => ({
  id: `id-${simplified}`,
  simplified,
  pinyin: 'x',
  pinyinNumeric: 'x',
  pinyinPlain: 'x',
  meaningsIt: ['x'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  createdAt: '',
  updatedAt: '',
  archived: false,
  ...over,
});

describe('file della lista', () => {
  it('corrisponde alle impronte in SHA256SUMS', () => {
    const sums = readFileSync(new URL('SHA256SUMS', dir), 'utf8');
    for (const line of sums.trim().split('\n')) {
      const [hash, name] = line.split(/\s+/);
      const actual = createHash('sha256')
        .update(readFileSync(new URL(name, dir)))
        .digest('hex');
      expect(actual, name).toBe(hash);
    }
  });
});

describe('parseHsk30', () => {
  it('10.969 righe e i conteggi attesi per livello (7 = fascia 7–9)', () => {
    expect(entries).toHaveLength(10_969);
    const per: Record<number, number> = {};
    for (const e of entries) per[e.level] = (per[e.level] ?? 0) + 1;
    expect(per).toEqual({
      1: 506,
      2: 750,
      3: 953,
      4: 972,
      5: 1059,
      6: 1123,
      7: 5606,
    });
    expect(per[7] + 0).toBe(5606);
  });

  it('ogni parola ha livello valido, caratteri, pinyin e posizione crescente', () => {
    entries.forEach((e, i) => {
      expect(e.zh.length).toBeGreaterThan(0);
      expect(e.py.length).toBeGreaterThan(0);
      expect(e.order).toBe(i);
    });
    expect(entries[0]).toMatchObject({ level: 1, zh: '的', py: 'de' });
    // Ordine di livello (poi di frequenza): i livelli non scendono mai.
    for (let i = 1; i < entries.length; i++)
      expect(entries[i].level).toBeGreaterThanOrEqual(entries[i - 1].level);
  });

  it("tutti i pinyin, ripuliti dall'erhua «r5», sono validi per l'app", () => {
    const bad = entries.filter((e) => !parsePinyin(listPinyin(e.py)).valid);
    expect(bad.map((e) => `${e.zh}:${e.py}`)).toEqual([]);
    expect(listPinyin('yǒukòngr5')).toBe('yǒukòngr');
    expect(listPinyin('nán dé yī jiàn')).toBe('nán dé yī jiàn');
  });

  it('ha la lettura comune delle parole, non il cognome o una variante rara', () => {
    const py = new Map(entries.map((e) => [e.zh, listPinyin(e.py).replace(/ /g, '')]));
    const expected = {
      还: 'hái',
      都: 'dōu',
      那: 'nà',
      过: 'guò',
      打: 'dǎ',
      说: 'shuō',
      听: 'tīng',
      重: 'zhòng',
      便宜: 'piányi',
      东西: 'dōngxi',
      大夫: 'dàifu',
      鸟: 'niǎo',
      好处: 'hǎochù',
      下载: 'xiàzài',
      奥运会: 'Àoyùnhuì',
      // I nomi propri restano maiuscoli.
      中国: 'Zhōngguó',
    };
    for (const [zh, reading] of Object.entries(expected))
      expect(py.get(zh), zh).toBe(reading);
    const rare = entries.filter((e) => /surname |^(old )?variant of|^abbr\./.test(e.en));
    expect(rare.map((e) => e.zh)).toEqual([]);
  });

  it('accetta la variabile con o senza window e rifiuta il resto', () => {
    expect(parseHsk30('HSK30="1\\t我\\twǒ\\tI\\n2\\t好\\thǎo\\tgood";')).toEqual([
      { level: 1, zh: '我', py: 'wǒ', en: 'I', order: 0 },
      { level: 2, zh: '好', py: 'hǎo', en: 'good', order: 1 },
    ]);
    expect(parseHsk30('window.HSK30="3\\t们\\tmen\\t(plural)";')).toHaveLength(1);
    expect(() => parseHsk30('niente')).toThrow(/non trovata/);
    expect(() => parseHsk30('HSK30="0\\t我\\twǒ\\tI";')).toThrow(/riga 1/);
    expect(() => parseHsk30('HSK30="10\\t我\\twǒ\\tI";')).toThrow(/riga 1/);
    expect(() => parseHsk30('HSK30="1\\t\\twǒ\\tI";')).toThrow(/riga 1/);
  });
});

describe('indice e assegnazione', () => {
  const index = buildHskIndex(entries);

  it('a parità di caratteri vince il livello più basso', () => {
    const dup: HskEntry[] = [
      { level: 4, zh: '行', py: 'xíng', en: 'ok', order: 0 },
      { level: 2, zh: '行', py: 'háng', en: 'row', order: 1 },
    ];
    expect(buildHskIndex(dup).byZh.get('行')?.level).toBe(2);
  });

  it('conta le parole uniche per livello', () => {
    const counts = countByLevel(index);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(index.byZh.size);
    expect(counts[1]).toBeLessThanOrEqual(506);
  });

  it('una parola in lista riceve livello e stato; una fuori lista solo lo stato', () => {
    expect(assignHsk({ simplified: '我', hskLevel: null }, index)).toEqual({
      hskState: 'in lista',
      hskLevel: index.byZh.get('我')!.level,
    });
    expect(assignHsk({ simplified: '非表列1', hskLevel: null }, index)).toEqual({
      hskState: 'fuori lista',
    });
  });

  it('un livello già presente non si cambia', () => {
    expect(assignHsk({ simplified: '我', hskLevel: 9 }, index)).toEqual({
      hskState: 'in lista',
    });
  });

  it('assignHskToLemmas cambia solo i lemmi che ne hanno bisogno e racconta i cambiamenti', () => {
    const l1 = lemma('我');
    const l2 = lemma('非表列2');
    const l3 = lemma('你', { hskState: 'in lista', hskLevel: 1 });
    const r = assignHskToLemmas([l1, l2, l3], index);
    expect(r.inList).toBe(2);
    expect(r.outOfList).toBe(1);
    expect(r.lemmas.map((l) => l.simplified)).toEqual(['我', '非表列2']);
    expect(r.lemmas[0]).toMatchObject({ hskState: 'in lista', hskLevelSource: 'list' });
    expect(r.lemmas[1].hskLevel).toBeNull();
    expect(r.changes[0].hskLevel).toEqual({ from: null, to: r.lemmas[0].hskLevel });
    // Una seconda applicazione non cambia più niente.
    expect(assignHskToLemmas(r.lemmas, index).lemmas).toHaveLength(0);
  });
});
