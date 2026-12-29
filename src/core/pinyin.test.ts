// Test delle funzioni pinyin: normalizzazione, forma numerica, ü, neutro, sillabe senza tono, ricerca.
import { describe, expect, it } from 'vitest';
import {
  parsePinyin,
  pinyinMatcher,
  pinyinNormalize,
  pinyinPlain,
  pinyinToNumeric,
  syllablesByCharacter,
} from './pinyin';

describe('pinyinNormalize', () => {
  it.each([
    ['ma1', 'mā'],
    ['ma2', 'má'],
    ['ma3', 'mǎ'],
    ['ma4', 'mà'],
    ['ni3 hao3', 'nǐ hǎo'],
    ['ni3hao3', 'nǐhǎo'],
    ['ying3xiang3', 'yǐngxiǎng'],
    ['ying3 xiang3', 'yǐng xiǎng'],
    ['  ying3   xiang3  ', 'yǐng xiǎng'],
  ])('numerico %s → %s', (input, out) => {
    expect(pinyinNormalize(input)).toBe(out);
  });

  it.each([
    ['hao3', 'hǎo'], // ao: segno sulla a
    ['gou3', 'gǒu'], // ou: segno sulla o
    ['xie4', 'xiè'], // ie: segno sulla e
    ['jiu4', 'jiù'], // iu: segno sulla u (ultima vocale)
    ['liu2', 'liú'],
    ['gui4', 'guì'], // ui: segno sulla i
    ['huai4', 'huài'],
    ['zhuang4', 'zhuàng'],
  ])('vocali multiple %s → %s', (input, out) => {
    expect(pinyinNormalize(input)).toBe(out);
  });

  it.each([
    ['lv4', 'lǜ'],
    ['lu:4', 'lǜ'],
    ['lü4', 'lǜ'],
    ['nv3', 'nǚ'],
    ['nu:3', 'nǚ'],
    ['lve4', 'lüè'],
    ['nve4', 'nüè'],
    ['lv', 'lü'],
  ])('ü scritta come v, u: o ü: %s → %s', (input, out) => {
    expect(pinyinNormalize(input)).toBe(out);
  });

  it.each([
    ['ma5', 'ma'],
    ['ma0', 'ma'],
    ['ma1ma5', 'māma'],
    ['de5', 'de'],
  ])('tono neutro %s → %s', (input, out) => {
    expect(pinyinNormalize(input)).toBe(out);
  });

  it('sillabe senza tono restano senza segni', () => {
    expect(pinyinNormalize('ma')).toBe('ma');
    expect(pinyinNormalize('yingxiang')).toBe('yingxiang');
  });

  it('inserisce l’apostrofo davanti a sillabe che iniziano per a, e, o', () => {
    expect(pinyinNormalize('xi1an1')).toBe("xī'ān");
    expect(pinyinNormalize("xi1'an1")).toBe("xī'ān");
    expect(pinyinNormalize("xī'ān")).toBe("xī'ān");
    expect(pinyinNormalize('tian1an1men2')).toBe("tiān'ānmén");
  });

  it('i diacritici restano invariati e coincidono con la forma numerica', () => {
    expect(pinyinNormalize('yǐngxiǎng')).toBe('yǐngxiǎng');
    expect(pinyinNormalize('yǐngxiǎng')).toBe(pinyinNormalize('ying3xiang3'));
    expect(pinyinNormalize('nǚ')).toBe(pinyinNormalize('nv3'));
  });

  it('gestisce maiuscole, erhua e sillabe nasali', () => {
    expect(pinyinNormalize('Bei3jing1')).toBe('Běijīng');
    expect(pinyinNormalize('yi4dian3r')).toBe('yìdiǎnr');
    expect(pinyinNormalize('n2')).toBe('ń');
  });

  it('accetta diacritici in forma scomposta (NFD)', () => {
    expect(pinyinNormalize('ma\u030C')).toBe('mǎ');
  });
});

describe('pinyinToNumeric', () => {
  it.each([
    ['yǐngxiǎng', 'ying3xiang3'],
    ['nǐ hǎo', 'ni3 hao3'],
    ['māma', 'ma1ma5'],
    ["xī'ān", 'xi1an1'],
    ['lǜ', 'lv4'],
    ['lüè', 'lve4'],
    ['jiù', 'jiu4'],
    ['ma', 'ma5'],
    ['ying3xiang3', 'ying3xiang3'],
    ['lu:4', 'lv4'],
    ['ma0', 'ma5'],
    ['yìdiǎnr', 'yi4dian3r'],
    ['Běijīng', 'Bei3jing1'],
  ])('%s → %s', (input, out) => {
    expect(pinyinToNumeric(input)).toBe(out);
  });

  it('restituisce stringa vuota se il pinyin non è valido', () => {
    expect(pinyinToNumeric('xyz')).toBe('');
    expect(pinyinToNumeric('')).toBe('');
  });
});

describe('parsePinyin', () => {
  it('riconosce input non validi', () => {
    expect(parsePinyin('hello').valid).toBe(false);
    expect(parsePinyin('3ma').valid).toBe(false);
    expect(parsePinyin('mǎ1').valid).toBe(true);
    expect(parsePinyin('xīān').valid).toBe(true); // due segni: divide in xī + ān
  });

  it('segnala se ci sono toni', () => {
    expect(parsePinyin('yingxiang').hasTone).toBe(false);
    expect(parsePinyin('ying3xiang').hasTone).toBe(true);
    expect(parsePinyin('yǐng').hasTone).toBe(true);
  });
});

describe('pinyinPlain e pinyinMatcher', () => {
  it('toglie toni, spazi e apostrofi', () => {
    expect(pinyinPlain('yǐng xiǎng')).toBe('yingxiang');
    expect(pinyinPlain("xī'ān")).toBe('xian');
    expect(pinyinPlain('lǜ')).toBe('lu');
    expect(pinyinPlain('lv4')).toBe('lu');
    expect(pinyinPlain('Běijīng')).toBe('beijing');
  });

  const lemma = {
    numeric: pinyinToNumeric('yǐngxiǎng'),
    plain: pinyinPlain('yǐngxiǎng'),
  };
  const match = (q: string) => pinyinMatcher(q)!(lemma.numeric, lemma.plain);

  it('trova la parola senza toni e con spazi', () => {
    expect(match('yingxiang')).toBe(true);
    expect(match('ying xiang')).toBe(true);
    expect(match('xiang')).toBe(true);
    expect(match('yingx')).toBe(true);
  });

  it('con i toni distingue toni diversi', () => {
    expect(match('yǐngxiǎng')).toBe(true);
    expect(match('ying3')).toBe(true);
    expect(match('ying2')).toBe(false);
    expect(match('ying3xiang')).toBe(true); // sillaba senza tono = qualsiasi tono
  });

  it('query vuota non produce confronto', () => {
    expect(pinyinMatcher('  ')).toBeNull();
  });
});

describe('divisione in sillabe', () => {
  it.each([
    ['kěnéng', 'ke3neng2'],
    ['gānggang', 'gang1gang5'],
    ['bàngōngshì', 'ban4gong1shi4'],
    ['dàngāo', 'dan4gao1'],
    ['shēngāo', 'shen1gao1'],
    ["nǚ'ér", 'nv3er2'],
    ['nǚér', 'nv3er2'],
    ["Xī'ān", 'Xi1an1'],
    ['xi1an1', 'xi1an1'],
    ['yìdiǎnr', 'yi4dian3r'],
  ])('%s → %s', (input, out) => {
    expect(pinyinToNumeric(input)).toBe(out);
  });
});

describe('syllablesByCharacter', () => {
  it('allinea una sillaba a ogni carattere, anche con ü, erhua e punteggiatura', () => {
    expect(syllablesByCharacter('有点儿，女儿。', "yǒudiǎnr, nǚ'ér.")).toEqual([
      'yǒu',
      'diǎn',
      'r',
      'nǚ',
      'ér',
    ]);
  });
  it('rinuncia se i conti non tornano', () => {
    expect(syllablesByCharacter('他三岁了', 'tā sān suì')).toBeNull();
    expect(syllablesByCharacter('abc', 'tā')).toBeNull();
  });
});
