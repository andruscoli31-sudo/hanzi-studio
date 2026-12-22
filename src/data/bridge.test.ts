// Test del ponte dal lato di Studio: arrivi accettati, completati, scartati, doppioni, fotografia dei lemmi e attività del giorno.
// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import esempio from '../ponte/contratto.prova.json';
import { statoInvio, ultimeRicevute } from '../ponte/contratto';
import type { Arrivo } from '../ponte/contratto';
import { Ponte } from '../ponte/deposito';
import { BridgeService } from './bridge';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

const arrivi = esempio.arrivi as Arrivo[];
let n = 0;
let repo: DexieArchiveRepository;
let bridge: BridgeService;

beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`bridge-${++n}`), '0.9.0');
  await repo.init();
  bridge = new BridgeService(repo, new Ponte(`ponte-studio-${n}`));
  await bridge.ponte.db.arrivi.bulkAdd(arrivi.slice(0, 3));
});
afterEach(() => bridge.ponte.chiudi());

const word = async () => (await bridge.pending()).find((p) => p.group.tipo === 'parola')!;
const phrase = async () =>
  (await bridge.pending()).find((p) => p.group.tipo === 'frase')!;
const lemma = (simplified: string, pinyin: string) =>
  repo.createLemma({
    simplified,
    pinyin,
    meaningsIt: ['prova'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  });

describe('arrivi da Interactive', () => {
  it('la stessa parola incontrata due volte è una sola proposta con due contesti', async () => {
    const p = await word();
    expect(p.group.arrivi).toHaveLength(2);
    expect(p.match).toBeNull();
    await bridge.accept([{ arrival: p }]);
    const { lemmas } = await repo.loadBridgeData();
    expect(lemmas).toHaveLength(1);
    // Senza italiano resta una bozza: l'inglese del dizionario non diventa mai la traduzione.
    expect(lemmas[0]).toMatchObject({
      simplified: '火锅',
      pinyinNumeric: 'huo3guo1',
      meaningsIt: [],
      meaningsEn: ['hotpot'],
    });
    expect((await repo.listExamples(lemmas[0].id)).map((e) => e.chinese).sort()).toEqual([
      '今天我们一起做火锅。',
      '冬天吃火锅最舒服。',
    ]);
    // Nessuno stato di ripasso; l'evento dice da dove viene.
    expect(await repo.listStatesForLemma(lemmas[0].id)).toEqual([]);
    const created = (await repo.listEvents(lemmas[0].id)).find(
      (e) => e.type === 'create',
    )!;
    expect(created.payload).toMatchObject({ source: 'interactive' });
    const last = ultimeRicevute(await bridge.ponte.db.ricevute.toArray());
    expect(statoInvio(p.group.arrivi[0].id, last)).toBe('accettata');
    expect(await bridge.countPending()).toBe(1);
  });

  it('una parola già in Studio riceve solo il contesto, anche se era archiviata', async () => {
    const l = await lemma('火锅', 'huǒguō');
    await repo.setArchived(l.id, true);
    const p = await word();
    expect(p.match?.id).toBe(l.id);
    await bridge.accept([{ arrival: p }]);
    const { lemmas } = await repo.loadBridgeData();
    expect(lemmas).toHaveLength(1);
    expect(lemmas[0]).toMatchObject({ archived: false, meaningsIt: ['prova'] });
    expect(await repo.listExamples(l.id)).toHaveLength(2);
  });

  it('stessi caratteri con un’altra lettura sono un’altra parola', async () => {
    await lemma('火锅', 'huo3guo4bu4');
    expect((await word()).match).toBeNull();
  });

  it('accettare due volte non crea doppioni (app chiusa prima della ricevuta)', async () => {
    const p = await word();
    await bridge.accept([{ arrival: p }]);
    await bridge.ponte.db.ricevute.clear();
    const again = await word();
    expect(again.match).not.toBeNull();
    await bridge.accept([{ arrival: again }]);
    const { lemmas } = await repo.loadBridgeData();
    expect(lemmas).toHaveLength(1);
    expect(await repo.listExamples(lemmas[0].id)).toHaveLength(2);
  });

  it('una frase può restare solo un esempio delle parole che contiene', async () => {
    const l = await lemma('时候', 'shíhou');
    const p = await phrase();
    expect(p.inSentence.map((x) => x.id)).toEqual([l.id]);
    await bridge.accept([{ arrival: p, asExample: true }]);
    expect((await repo.loadBridgeData()).lemmas).toHaveLength(1);
    expect((await repo.listExamples(l.id))[0].translationIt).toMatch(/Shanghai/);
  });

  it('modifica prima di accettare, scarta e riprende', async () => {
    const p = await word();
    await bridge.accept([
      { arrival: p, edit: { pinyin: 'huo3 guo1', meaning: 'pentola mongola; hot pot' } },
    ]);
    expect((await repo.loadBridgeData()).lemmas[0].meaningsIt).toEqual([
      'pentola mongola',
      'hot pot',
    ]);
    const f = await phrase();
    const ids = f.group.arrivi.map((a) => a.id);
    await bridge.discard(ids);
    expect(await bridge.countPending()).toBe(0);
    expect(await bridge.encounters(f.group.zh)).toHaveLength(0);
    await bridge.restore(ids);
    expect(await bridge.countPending()).toBe(1);
    expect(await bridge.encounters('时候')).toHaveLength(1);
  });

  it('la fotografia dei lemmi e la giornata seguono i ripassi, anche annullati', async () => {
    const l = await lemma('火锅', 'huǒguō');
    const { review } = await repo.recordReview({
      lemmaId: l.id,
      competency: 'recognition',
      rating: 1,
      responseMs: 90_000,
      sessionId: null,
    });
    await bridge.project();
    expect(await bridge.ponte.db.stati.get('火锅')).toMatchObject({
      lemmaId: l.id,
      stato: 'studio',
      significato: 'prova',
      debole: true,
    });
    expect(await bridge.ponte.db.giornate.toArray()).toMatchObject([
      { app: 'studio', minuti: 1, attivita: 1, parole: 1 },
    ]);
    await repo.undoReview(review.id);
    await repo.setArchived(l.id, true);
    await bridge.project();
    expect(await bridge.ponte.db.stati.count()).toBe(0);
    expect(await bridge.ponte.db.giornate.toArray()).toMatchObject([
      { attivita: 0, parole: 0 },
    ]);
  });
});
