// Test del collegamento tra catalogo e archivio: griglia HSK, aggiunta automatica, aggiunta multipla, completamento, testi e grammatica.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { grammarQueue } from '../core/grammar';
import type { LemmaInput } from '../core/model';
import { catalogSource } from './catalogo';
import type { CatalogSource } from './catalogo';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';

let n = 0;
let db: HanziDb;
let repo: DexieArchiveRepository;
const offline: CatalogSource = {
  manifest: () => Promise.reject(new Error('offline')),
  load: () => Promise.reject(new Error('offline')),
  grammar: () => Promise.reject(new Error('offline')),
  sync: () => Promise.reject(new Error('offline')),
  subscribe: () => () => undefined,
};
const make = async (catalog: CatalogSource = catalogSource) => {
  db = new HanziDb(`catalogo-archivio-${++n}`);
  repo = new DexieArchiveRepository(db, '0.10.0', () => new Date(), catalog);
  await repo.init();
};
const input = (simplified: string, extra: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified,
  pinyin: '',
  meaningsIt: [],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
  ...extra,
});
const tagsOf = async (id: string) => (await repo.getLemma(id))!.tags.map((t) => t.name);

describe('catalogo e archivio', () => {
  beforeEach(() => make());

  it('«Studia» nella griglia HSK: significato italiano, frase collegata e niente bozza', async () => {
    const lemma = (await repo.studyHskWord('朋友'))!;
    expect(lemma).toMatchObject({
      pinyin: 'péngyou',
      hskLevel: 1,
      hskLevelSource: 'list',
      hskState: 'in lista',
    });
    expect(lemma.meaningsIt.length).toBeGreaterThan(0);
    expect(lemma.meaningsEn.length).toBeGreaterThan(0);
    expect(await tagsOf(lemma.id)).toEqual([]);
    const [example] = await repo.listExamples(lemma.id);
    expect(example).toMatchObject({
      chinese: '她是我的朋友。',
      translationIt: 'Lei è una mia amica.',
    });
    expect(await db.srsStates.count()).toBe(0);
    const events = await db.events.toArray();
    expect(events.map((e) => `${e.type} ${e.entityType}`).sort()).toEqual([
      'create example',
      'create lemma',
    ]);
  });

  it('una parola che il catalogo non ha, o il catalogo irraggiungibile: bozza come prima', async () => {
    const missing = (await repo.studyHskWord('爸爸'))!;
    expect(missing.meaningsIt).toEqual([]);
    expect(await tagsOf(missing.id)).toEqual(['da-completare']);
    await make(offline);
    const lemma = (await repo.studyHskWord('朋友'))!;
    expect(lemma.meaningsEn.length).toBeGreaterThan(0);
    expect(await tagsOf(lemma.id)).toEqual(['da-completare']);
  });

  it('l’aggiunta automatica usa il catalogo per le parole che conosce', async () => {
    await repo.createLemma(input('测试', { pinyin: 'cèshì', meaningsIt: ['prova'] }));
    await repo.setSetting('hsk.autoAddThreshold', 50);
    const words = await catalogSource.load('lemmi', 1);
    for (let i = 0; i < 40; i++) {
      (repo as unknown as { autoAddRunning: null }).autoAddRunning = null;
      if (!(await repo.autoAddHskWords())) break;
    }
    const added = (await db.lemmas.toArray()).filter((l) => l.simplified !== '测试');
    expect(added.length).toBeGreaterThan(10);
    for (const l of added) {
      const known = words.some((w) => w.simplified === l.simplified);
      expect(l.meaningsIt.length > 0).toBe(known);
      expect(await tagsOf(l.id)).toEqual(known ? [] : ['da-completare']);
    }
  });

  it('aggiunta multipla: niente doppioni, nemmeno archiviati o ripetuti; frasi condivise una volta sola', async () => {
    const old = await repo.createLemma(
      input('朋友', { pinyin: 'péng you', meaningsIt: ['mio'] }),
    );
    await repo.setArchived(old.id, true);
    const draft = await repo.createLemma(input('水'));
    const items = [
      ...(await catalogSource.load('lemmi', 1)),
      ...(await catalogSource.load('lemmi', 2)),
    ];
    const eventsBefore = await db.events.count();
    const summary = await repo.addCatalogWords([...items, items[0]]);
    const known = items.filter((i) => ['朋友', '水'].includes(i.simplified)).length;
    expect(summary).toMatchObject({ added: items.length - known, archived: 1 });
    expect(summary.present).toBe(known - 1);
    expect((await repo.getLemma(old.id))!.lemma).toMatchObject({
      archived: true,
      meaningsIt: ['mio'],
    });
    expect((await repo.getLemma(draft.id))!.lemma.meaningsIt).toEqual([]);
    expect(await db.events.count()).toBe(eventsBefore + summary.added + summary.examples);
    expect(await db.srsStates.count()).toBe(0);

    const examples = await repo.listAllExamples();
    expect(new Set(examples.map((e) => e.chinese)).size).toBe(examples.length);
    const tea = examples.find((e) => e.chinese === '我喜欢喝茶。')!;
    expect(tea.lemmaIds.length).toBeGreaterThan(1);
    // Fuori dalla lista HSK il livello resta vuoto.
    const egg = (await db.lemmas.where('simplified').equals('茶叶蛋').first())!;
    expect(egg).toMatchObject({ hskLevel: null, hskState: 'fuori lista' });

    expect(await repo.addCatalogWords(items)).toMatchObject({ added: 0, examples: 0 });
    expect(await db.lemmas.count()).toBe(items.length - known + 2);
  });

  it('una frase già scritta dall’utente si collega senza cambiare', async () => {
    const mine = await repo.createLemma(
      input('茶', { pinyin: 'chá', meaningsIt: ['tè'] }),
    );
    await repo.addExample({
      lemmaIds: [mine.id],
      chinese: '我喜欢喝茶。',
      pinyin: '',
      translationIt: 'Amo il tè',
    });
    const like = (await catalogSource.load('lemmi', 1)).filter(
      (l) => l.simplified === '喜欢',
    );
    expect(like).toHaveLength(1);
    await repo.addCatalogWords(like);
    const [example, ...rest] = await repo.listAllExamples();
    expect(rest).toEqual([]);
    expect(example).toMatchObject({ translationIt: 'Amo il tè', pinyin: '' });
    expect(example.lemmaIds).toHaveLength(2);
  });

  it('le frasi si aggiungono solo alle parole già in archivio', async () => {
    const phrases = await catalogSource.load('frasi', 1);
    expect(await repo.addCatalogPhrases(phrases)).toEqual({
      added: 0,
      skipped: phrases.length,
    });
    const l = await repo.createLemma(
      input('学校', { pinyin: 'xuéxiào', meaningsIt: ['scuola'] }),
    );
    expect(await repo.addCatalogPhrases(phrases)).toEqual({
      added: 1,
      skipped: phrases.length - 1,
    });
    expect((await repo.listExamples(l.id))[0].chinese).toBe('今天我去学校。');
  });

  it('«Completa dal catalogo»: l’anteprima non scrive, la conferma riempie solo i campi vuoti', async () => {
    const travel = await repo.createLemma(
      input('旅行', { notes: 'mia nota', tags: ['da-completare', 'viaggi'] }),
    );
    const mine = await repo.createLemma(
      input('朋友', { pinyin: 'péngyou', meaningsIt: ['amicone'] }),
    );
    const events = await db.events.count();
    const plan = await repo.previewCatalogCompletion();
    expect(plan.map((c) => [c.zh, c.pinyin, c.patch.meaningsIt])).toEqual([
      ['旅行', 'lǚxíng', ['viaggiare', 'viaggio']],
    ]);
    expect(await db.events.count()).toBe(events);

    expect(await repo.applyCatalogCompletion(plan.map((c) => c.lemmaId))).toBe(1);
    expect((await repo.getLemma(travel.id))!.lemma).toMatchObject({
      pinyin: 'lǚxíng',
      meaningsIt: ['viaggiare', 'viaggio'],
      partOfSpeech: 'verb',
      notes: 'mia nota',
    });
    expect(await tagsOf(travel.id)).toEqual(['viaggi']);
    expect((await repo.getLemma(mine.id))!.lemma.meaningsIt).toEqual(['amicone']);
    const reasons = (await db.events.where('entityId').equals(travel.id).toArray()).map(
      (e) => (e.payload as { reason?: string }).reason,
    );
    expect(reasons).toContain('catalog.complete');
    // Una seconda conferma, o un lemma completato nel frattempo, non cambia nulla.
    expect(await repo.applyCatalogCompletion([travel.id, mine.id])).toBe(0);
  });

  it('«Apri nel lettore» crea un solo testo, anche dopo averlo archiviato', async () => {
    const [dialogue] = await catalogSource.load('dialoghi', 1);
    const first = await repo.openCatalogText(dialogue);
    expect(first).toMatchObject({
      id: `catalogo-${dialogue.id}`,
      source: 'Catalogo Hanzi Studio',
    });
    await repo.updateText(first.id, { customWords: ['你好'] });
    expect((await repo.openCatalogText(dialogue)).customWords).toEqual(['你好']);
    await repo.archiveText(first.id);
    expect(await repo.listTexts()).toHaveLength(0);
    await repo.openCatalogText(dialogue);
    expect(await repo.listTexts()).toHaveLength(1);
    expect(await db.texts.count()).toBe(1);
  });

  it('grammatica: in coda le 12 iniziali, quelle scelte e quelle con uno stato', async () => {
    const cards = await catalogSource.grammar();
    const queue = async () =>
      grammarQueue(
        cards,
        await repo.listGrammarStates(),
        new Date(),
        await repo.grammarChoices(),
      ).map((c) => c.id);
    expect(await queue()).toHaveLength(12);
    expect(await queue()).not.toContain('gram-ma-domanda');
    await repo.setGrammarActive(['gram-ma-domanda'], true);
    await repo.setGrammarActive(['ba'], false);
    expect(await queue()).toContain('gram-ma-domanda');
    expect(await queue()).not.toContain('ba');
    // Con uno stato la scheda torna in coda alla scadenza, qualunque sia la scelta.
    await repo.recordGrammarReview({
      structureId: 'ba',
      rating: 1,
      responseMs: 1,
      outcome: { steps: [], errors: [] },
    });
    const later = new Date(Date.now() + 90 * 86_400_000);
    const states = await repo.listGrammarStates();
    expect(
      grammarQueue(cards, states, later, await repo.grammarChoices()).map((c) => c.id),
    ).toContain('ba');
  });
});
