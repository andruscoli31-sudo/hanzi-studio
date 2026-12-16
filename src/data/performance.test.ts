// Test di performance: 5.000 lemmi di prova, la ricerca deve rispondere in meno di 100 ms.
// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { pinyinNormalize, pinyinPlain, pinyinToNumeric } from '../core/pinyin';
import type { Lemma } from '../core/model';
import { DEFAULT_SEARCH } from '../core/search';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const SYL = [
  'ma',
  'shi',
  'zhong',
  'guo',
  'ren',
  'xue',
  'sheng',
  'hao',
  'ying',
  'xiang',
  'lv',
  'ai',
];
const HAN =
  '的一是不了人我在有他这中大来上国个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可她里后小么心多天而能好都然没日于起还发成事只作当想看文无开手十用主行方又如前所本见经头面公同三已老从动两长知民样现分将外但身些与高意进把法此实回二理美点月明其种声全工己话儿者向情部正名定女问力机给等几很业最间新什打便位因重被走电四第门相次东政海口使教西再平真听世气信北少关并内加化由却代军产入先山五太水万市眼体别处总才场师书比住员九笑性通目华报立马命张活难神数件安表原车白应路期叫死常提感金何更反合放做系计或司利受光王果亲界及今京务制解各任至清物台象记边共风战干接它许八特觉望直服毛林题建南度统色字请交爱让认算论百吃义科怎元社术结六功指思非流每青管夫连远资队跟带花快条院变联言权往展该领传近留红治决周保达办运武半候七必城父强步完革深区即求品士转量空甚众技轻程告江语英基派满式李息写呢识极令黄德收脸钱党倒未持取设始版双历越史商千片容研像找友孩站广改议形委早房音火际则首单据导影失拿网香似斯专石若兵弟谁校读志飞观争究包组造落视济喜离虽坏兴切';

function makeLemma(i: number): Lemma {
  const a = SYL[i % SYL.length];
  const b = SYL[(i * 7) % SYL.length];
  const pin = `${a}${(i % 4) + 1}${b}${((i >> 2) % 4) + 1}`;
  const iso = new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString();
  return {
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    simplified: HAN[i % HAN.length] + HAN[(i * 13) % HAN.length],
    pinyin: pinyinNormalize(pin),
    pinyinNumeric: pinyinToNumeric(pin),
    pinyinPlain: pinyinPlain(pin),
    meaningsIt: [`significato ${i}`, `parola numero ${i % 100}`],
    meaningsEn: [`meaning ${i}`],
    partOfSpeech: null,
    hskLevel: ((i % 6) + 1) as Lemma['hskLevel'],
    notes: i % 10 === 0 ? 'nota di prova' : '',
    categoryId: null,
    createdAt: iso,
    updatedAt: iso,
    archived: i % 50 === 0,
  };
}

describe('performance della ricerca', () => {
  it('cerca su 5.000 lemmi in meno di 100 ms', async () => {
    const repo = new DexieArchiveRepository(new HanziDb('test-perf'), '0.2.0');
    await repo.db.lemmas.bulkAdd(Array.from({ length: 5000 }, (_, i) => makeLemma(i)));

    const t0 = performance.now();
    await repo.search(DEFAULT_SEARCH); // primo caricamento dal database
    const cold = performance.now() - t0;

    const queries = [
      'yingxiang',
      'ying3',
      'xué',
      '中',
      'significato 4999',
      'nota',
      'zzz',
    ];
    const times: number[] = [];
    for (const q of queries) {
      for (const sort of ['createdAt', 'pinyin', 'simplified'] as const) {
        const t = performance.now();
        await repo.search({ ...DEFAULT_SEARCH, query: q, sort, hskLevel: null });
        times.push(performance.now() - t);
      }
    }
    const worst = Math.max(...times);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    console.log(
      `[performance] 5.000 lemmi: primo caricamento ${cold.toFixed(1)} ms, ricerca media ${avg.toFixed(1)} ms, peggiore ${worst.toFixed(1)} ms`,
    );
    expect(worst).toBeLessThan(100);
    expect(
      (await repo.search({ ...DEFAULT_SEARCH, query: 'significato 4999' })).length,
    ).toBe(1);
  });
});
