// Test del repository per la lista HSK 3.0: assegnazione al salvataggio, «Studia», aggiunta automatica, applicazione delle Bozze.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { loadHskIndex } from './hskList';
import type { LemmaInput } from '../core/model';
import { planDraftChanges, parseDraftResponse, listDrafts } from '../core/drafts';

const input = (zh: string, over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified: zh,
  pinyin: 'ni3',
  meaningsIt: ['x'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
  ...over,
});

let n = 0;
let repo: DexieArchiveRepository;
beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-hskrepo-${n++}`), '0.7.3');
  await repo.init();
});

/** Crea `count` parole nuove fuori lista (nessuna risposta). */
async function addNew(count: number) {
  for (let i = 0; i < count; i++) await repo.createLemma(input(`非表${n}x${i}`));
}

describe('lista HSK al salvataggio', () => {
  it('una parola in lista riceve stato e livello; una fuori lista resta senza livello', async () => {
    const index = await loadHskIndex();
    const a = await repo.createLemma(input('朋友'));
    expect(a).toMatchObject({
      hskState: 'in lista',
      hskLevel: index.byZh.get('朋友')!.level,
      hskLevelSource: 'list',
    });
    const b = await repo.createLemma(input('非表一'));
    expect(b).toMatchObject({ hskState: 'fuori lista', hskLevel: null });
  });

  it('un livello inserito a mano non viene sovrascritto dalla lista', async () => {
    const a = await repo.createLemma(input('朋友', { hskLevel: 5 }));
    expect(a).toMatchObject({
      hskLevel: 5,
      hskLevelSource: 'manual',
      hskState: 'in lista',
    });
  });
});

describe('«Studia» e griglia', () => {
  it('aggiunge la parola con il tag da-completare e la manda alle Bozze; la seconda volta non duplica', async () => {
    await repo.createLemma(input('非表一'));
    const lemma = await repo.studyHskWord('谢谢');
    expect(lemma).toMatchObject({
      simplified: '谢谢',
      hskState: 'in lista',
      meaningsIt: [],
    });
    expect(lemma!.meaningsEn.length).toBe(1);
    const details = await repo.getLemma(lemma!.id);
    expect(details!.tags.map((t) => t.name)).toContain('da-completare');
    await repo.studyHskWord('谢谢');
    expect(
      (await repo.db.lemmas.where('simplified').equals('谢谢').toArray()).length,
    ).toBe(1);
    const drafts = listDrafts(await repo.db.lemmas.toArray());
    expect(drafts.map((d) => d.lemma.simplified)).toEqual(
      expect.arrayContaining(['谢谢', '非表一']),
    );
    expect(await repo.studyHskWord('非表una')).toBeNull();
  });

  it("riattiva una parola archiviata invece di crearne un'altra", async () => {
    const a = await repo.createLemma(input('朋友'));
    await repo.setArchived(a.id, true);
    await repo.studyHskWord('朋友');
    expect(await repo.db.lemmas.where('simplified').equals('朋友').count()).toBe(1);
    expect((await repo.db.lemmas.get(a.id))?.archived).toBe(false);
  });

  it('listHskProgress segna come iniziate le parole con almeno una risposta', async () => {
    const a = await repo.createLemma(input('朋友'));
    await repo.createLemma(input('谢谢'));
    await repo.recordReview({
      lemmaId: a.id,
      competency: 'recognition',
      rating: 3,
      presentation: 'flip',
      sessionId: null,
    } as never);
    const progress = await repo.listHskProgress();
    expect(progress.find((p) => p.zh === '朋友')?.started).toBe(true);
    expect(progress.find((p) => p.zh === '谢谢')?.started).toBe(false);
  });
});

describe('aggiunta automatica', () => {
  it('con 9 parole nuove e soglia 10 aggiunge le prossime dieci della lista', async () => {
    await addNew(9);
    const before = await repo.db.lemmas.count();
    const summary = await repo.autoAddHskWords();
    expect(summary?.count).toBe(10);
    expect(await repo.db.lemmas.count()).toBe(before + 10);
    expect(summary!.fromLevel).toBe(1);
    expect(await repo.getSetting('hsk.autoAdd.last')).toMatchObject({ count: 10 });
    const added = await repo.db.lemmas
      .where('simplified')
      .anyOf(summary!.words)
      .toArray();
    expect(added.every((l) => l.hskState === 'in lista')).toBe(true);
  });

  it('con 30 parole nuove non aggiunge niente', async () => {
    await addNew(30);
    const before = await repo.db.lemmas.count();
    expect(await repo.autoAddHskWords()).toBeNull();
    expect(await repo.db.lemmas.count()).toBe(before);
  });

  it('non aggiunge a un archivio vuoto, né se è spenta; la soglia è modificabile', async () => {
    expect(await repo.autoAddHskWords()).toBeNull();
    await addNew(9);
    await repo.setSetting('hsk.autoAdd', false);
    expect(await repo.autoAddHskWords()).toBeNull();
    await repo.setSetting('hsk.autoAdd', true);
    await repo.setSetting('hsk.autoAddThreshold', 5);
    expect(await repo.autoAddHskWords()).toBeNull();
  });

  it("non riaggiunge parole già nell'archivio, nemmeno archiviate; chiamate ravvicinate aggiungono una sola decina", async () => {
    const first = await repo.studyHskWord((await loadHskIndex()).entries[0].zh);
    await repo.setArchived(first!.id, true);
    const [a, b] = await Promise.all([repo.autoAddHskWords(), repo.autoAddHskWords()]);
    expect(a).toBe(b);
    expect(a!.words).not.toContain(first!.simplified);
    expect(await repo.db.lemmas.count()).toBe(11);
  });
});

describe('Bozze: applicazione della risposta', () => {
  it("applica un JSON valido solo dopo l'anteprima, aggiunge le note e toglie il tag a parola completa", async () => {
    const lemma = (await repo.studyHskWord('谢谢'))!;
    const parsed = parseDraftResponse(
      '```json\n[{"zh":"谢谢","py":"xièxie","it":"grazie; ringraziare","en":"thanks","note":"molto comune"}]\n```',
    );
    expect(parsed.issues).toEqual([]);
    const lemmas = await repo.db.lemmas.toArray();
    const plan = planDraftChanges(parsed.items, lemmas);
    expect(plan.changes).toHaveLength(1);
    expect(plan.changes[0].fields.map((f) => f.field)).toEqual(
      expect.arrayContaining(['meaningsIt', 'notes']),
    );
    // Prima della conferma niente è cambiato.
    expect((await repo.db.lemmas.get(lemma.id))?.meaningsIt).toEqual([]);
    expect(await repo.applyDraftChanges(plan.changes)).toBe(1);
    const after = (await repo.db.lemmas.get(lemma.id))!;
    expect(after.meaningsIt).toEqual(['grazie', 'ringraziare']);
    expect(after.notes).toBe('molto comune');
    expect((await repo.getLemma(lemma.id))!.tags.map((t) => t.name)).not.toContain(
      'da-completare',
    );
    const events = await repo.listEvents(lemma.id);
    expect(
      events.some((e) => (e.payload as { reason?: string }).reason === 'drafts.ai'),
    ).toBe(true);
  });
});
