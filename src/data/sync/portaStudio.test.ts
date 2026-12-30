// Test della sincronizzazione di Studio con due dispositivi e un server finto: ripassi sommati, doppioni uniti, eliminazioni, convergenza.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { LemmaInput, Rating } from '../../core/model';
import { dayKey } from '../../core/day';
import { readTutorImport } from '../../core/activityImport';
import { TUTOR_EXAMPLE } from '../../core/tutorPrompt';
import { scheduleReview } from '../../core/srs';
import { MotoreSincro } from '../../ponte/sincro';
import type { Remoto, RigaRemota } from '../../ponte/sincro';
import { HanziDb } from '../db';
import { DexieArchiveRepository } from '../dexieRepository';
import type { GoalFacts } from '../pond';
import { portaStudio } from './portaStudio';

let n = 0;
let clock = Date.parse('2026-12-01T08:00:00.000Z');
const now = () => new Date(clock);
const tick = (minutes = 1) => void (clock += minutes * 60_000);

/** Server finto con le stesse regole di supabase/hanzi-comune.sql (provato a parte in sincro.test.ts). */
function server() {
  const rows = new Map<string, RigaRemota>();
  let seq = 0;
  const remoto: Remoto = {
    utente: async () => 'io',
    scarica: async (app, after, limit) =>
      structuredClone(
        [...rows.values()]
          .filter((r) => r.app === app && (r.seq ?? 0) > after)
          .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
          .slice(0, limit),
      ),
    invia: async (list) => {
      for (const r of structuredClone(list)) {
        const k = `${r.tabella}|${r.id}`;
        const old = rows.get(k);
        if (old && r.tabella === 'events') continue;
        if (old && old.aggiornato > r.aggiornato) continue;
        rows.set(k, { ...r, seq: ++seq });
      }
      return list.length;
    },
  };
  return { rows, remoto };
}

async function device(remoto: Remoto, name: string) {
  const db = new HanziDb(`sync-${++n}`);
  const repo = new DexieArchiveRepository(db, '0.9.0', now);
  await repo.init();
  await repo.setSetting('deviceId', name);
  (repo as unknown as { deviceId: string }).deviceId = name;
  const porta = portaStudio(db, {
    onChange: () => repo.refresh(),
    deviceId: () => repo.getDeviceId(),
    now,
  });
  const motore = new MotoreSincro(porta, remoto, name, { nome: `motore-${n}`, ora: now });
  return { db, repo, porta, sync: () => (tick(), motore.sincronizza()) };
}
type Device = Awaited<ReturnType<typeof device>>;

const input = (simplified: string, over: Partial<LemmaInput> = {}): LemmaInput => ({
  simplified,
  pinyin: 'huo3guo1',
  meaningsIt: ['hot pot'],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  tags: [],
  ...over,
});
const answer = (d: Device, lemmaId: string, rating: Rating = 3) => {
  tick(60 * 24);
  return d.repo.recordReview({
    lemmaId,
    competency: 'recognition',
    rating,
    responseMs: 2000,
    sessionId: null,
  });
};
/** Tutto ciò che viaggia, in ordine: due dispositivi allineati danno lo stesso testo. */
const content = async (d: Device) =>
  (await d.porta.leggi())
    .map((r) => JSON.stringify([r.tabella, r.id, sortKeys(r.dati)]))
    .sort();
const sortKeys = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(sortKeys)
    : x && typeof x === 'object'
      ? Object.fromEntries(
          Object.entries(x)
            .filter(([, v]) => v !== undefined)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, sortKeys(v)]),
        )
      : x;

let s: ReturnType<typeof server>;
let a: Device;
let b: Device;
beforeEach(async () => {
  s = server();
  a = await device(s.remoto, 'telefono');
  b = await device(s.remoto, 'computer');
});
const align = async () => {
  for (let i = 0; i < 2; i++) {
    await a.sync();
    await b.sync();
  }
  await a.sync();
};

describe('sincronizzazione di Studio', () => {
  it('porta un archivio completo su un dispositivo vuoto e poi non ha più niente da dire', async () => {
    const cat = await a.repo.createCategory('Cucina', null);
    const l = await a.repo.createLemma(
      input('火锅', { tags: ['cibo', 'inverno'], categoryId: cat.id }),
    );
    await a.repo.addExample({
      lemmaIds: [l.id],
      chinese: '冬天吃火锅。',
      pinyin: '',
      translationIt: '',
    });
    await answer(a, l.id);
    await a.repo.setSetting('srs.newCardsPerDay', 7);
    await align();
    expect(await content(b)).toEqual(await content(a));
    const there = await b.repo.getLemma(l.id);
    expect(there?.tags.map((t) => t.name)).toEqual(['cibo', 'inverno']);
    expect(await b.repo.getSetting('srs.newCardsPerDay')).toBe(7);
    expect(await b.repo.getDeviceId()).toBe('computer');
    expect(await b.repo.listStatesForLemma(l.id)).toHaveLength(1);
    expect((await a.sync()).inviate).toBe(0);
    expect((await b.sync()).inviate).toBe(0);
  });

  it('porta contenuti dell’AI, risposte e giorni', async () => {
    const [{ activity }] = await a.repo.importActivities(
      readTutorImport(JSON.stringify(TUTOR_EXAMPLE)).activities,
    );
    await align();
    await b.repo.setActivityStep(activity.id, 1, 1000);
    await b.repo.answerActivity(activity.id, {
      questionId: 'q1',
      choice: 0,
      correct: false,
      ms: 500,
      answeredAt: now().toISOString(),
    });
    await b.db.days.put({
      id: '2026-12-01',
      dueAtStart: 4,
      goal: 100,
      points: 9,
      createdAt: now().toISOString(),
      updatedAt: now().toISOString(),
    });
    await align();
    expect(await content(a)).toEqual(await content(b));
    expect((await a.repo.getActivity(activity.id))?.progress).toMatchObject({
      step: 1,
      ms: 1500,
      answers: [{ questionId: 'q1' }],
    });
    expect((await a.db.days.get('2026-12-01'))?.points).toBe(9);
  });

  it('i ripassi fatti senza rete su due dispositivi si sommano in ordine di data', async () => {
    const l = await a.repo.createLemma(input('火锅'));
    await answer(a, l.id, 3);
    await align();
    // Alternati: telefono, computer, telefono, computer.
    const dates: [Rating, Date][] = [];
    for (const [d, r] of [
      [a, 3],
      [b, 1],
      [a, 4],
      [b, 2],
    ] as [Device, Rating][]) {
      const { review } = await answer(d, l.id, r);
      dates.push([r, new Date(review.answeredAt)]);
    }
    await align();
    const [sa] = await a.repo.listStatesForLemma(l.id);
    const [sb] = await b.repo.listStatesForLemma(l.id);
    expect(sb).toEqual(sa);
    expect(await a.db.reviews.count()).toBe(5);
    // Uguale a chi avesse risposto a tutto su un dispositivo solo.
    const first = (await a.db.reviews.orderBy('answeredAt').first())!;
    let expected = scheduleReview(
      null,
      { lemmaId: l.id, competency: 'recognition', newId: () => 'x' },
      first.rating,
      new Date(first.answeredAt),
    );
    for (const [r, at] of dates)
      expected = scheduleReview(
        expected,
        { lemmaId: l.id, competency: 'recognition', newId: () => 'x' },
        r,
        at,
      );
    expect({ ...sa, id: 'x' }).toEqual(expected);
    // L'annullamento vale ancora per l'ultima risposta, anche se data sull'altro dispositivo.
    const last = (await a.db.reviews.orderBy('answeredAt').last())!;
    await a.repo.undoReview(last.id);
    await align();
    expect(await b.db.reviews.count()).toBe(4);
    expect((await b.repo.listStatesForLemma(l.id))[0].reps).toBe(4);
    expect(await content(b)).toEqual(await content(a));
  });

  it('la stessa parola creata su due dispositivi diventa una, senza perdere ripassi, note, frasi o tag', async () => {
    const la = await a.repo.createLemma(
      input('火锅', { tags: ['cibo'], notes: 'nota A' }),
    );
    tick();
    const lb = await b.repo.createLemma(
      input('火锅', {
        tags: ['viaggio'],
        notes: 'nota B',
        meaningsIt: ['pentola cinese'],
      }),
    );
    for (const [d, id] of [
      [a, la.id],
      [b, lb.id],
    ] as [Device, string][]) {
      await answer(d, id);
      await d.repo.addExample({
        lemmaIds: [id],
        chinese: '我们吃火锅。',
        pinyin: '',
        translationIt: '',
      });
    }
    await align();
    expect(await a.db.lemmas.count()).toBe(1);
    const got = (await b.repo.getLemma(la.id))!;
    expect(got.lemma).toMatchObject({
      meaningsIt: ['pentola cinese'],
      notes: 'nota A\n\nnota B',
    });
    expect(got.tags.map((t) => t.name)).toEqual(['cibo', 'viaggio']);
    expect((await b.repo.listStatesForLemma(la.id))[0].reps).toBe(2);
    expect(await b.repo.listExamples(la.id)).toHaveLength(1);
    // La scheda tolta resta scritta per intero nel log.
    const merge = (await a.db.events.get(`merge:${lb.id}`))!;
    expect(merge.payload).toMatchObject({ to: la.id, removed: { notes: 'nota B' } });
    expect(await content(b)).toEqual(await content(a));
  });

  it('un ripasso fatto altrove sulla scheda già unita segue quella rimasta', async () => {
    const c = await device(s.remoto, 'tablet');
    const la = await a.repo.createLemma(input('火锅'));
    tick();
    const lb = await b.repo.createLemma(input('火锅'));
    await b.sync();
    await c.sync(); // il tablet conosce solo la scheda del computer
    await align();
    await answer(c, lb.id);
    await c.sync();
    await align();
    await c.sync();
    expect(await a.db.lemmas.count()).toBe(1);
    expect((await a.repo.listStatesForLemma(la.id))[0].reps).toBe(1);
    expect(await content(c)).toEqual(await content(a));
  });

  it('due schede uguali create apposta sullo stesso dispositivo restano due', async () => {
    await a.repo.createLemma(input('行', { pinyin: 'xing2' }));
    await a.repo.createLemma(input('行', { pinyin: 'xing2' }));
    await align();
    expect(await b.db.lemmas.count()).toBe(2);
  });

  it('modifiche ed eliminazioni arrivano; il log eventi non perde niente', async () => {
    const l = await a.repo.createLemma(input('火锅', { tags: ['cibo'] }));
    const ex = await a.repo.addExample({
      lemmaIds: [l.id],
      chinese: '火锅很好吃。',
      pinyin: '',
      translationIt: '',
    });
    await align();
    tick();
    await b.repo.updateLemma(l.id, input('火锅', { meaningsIt: ['fonduta'], tags: [] }));
    await b.repo.deleteExample(ex.id);
    const tag = (await b.repo.listTags())[0];
    await b.repo.deleteTag(tag.tag.id);
    const events = await b.db.events.count();
    await b.sync();
    await a.sync();
    expect((await a.repo.getLemma(l.id))?.lemma.meaningsIt).toEqual(['fonduta']);
    expect(await a.repo.listExamples(l.id)).toHaveLength(0);
    expect(await a.repo.listTags()).toHaveLength(0);
    expect(await a.db.events.count()).toBe(events);
  });

  it('le chiavi tecniche del dispositivo non escono e non entrano', async () => {
    await a.repo.setSetting('backup.lastAt', '2026-01-01');
    await align();
    expect([...s.rows.keys()].filter((k) => k.startsWith('settings|'))).not.toContain(
      'settings|backup.lastAt',
    );
    await b.porta.applica([
      {
        app: 'studio',
        tabella: 'settings',
        id: 'deviceId',
        aggiornato: now().toISOString(),
        eliminato: false,
        dispositivo: 'x',
        dati: { key: 'deviceId', value: 'rubato' },
      },
    ]);
    expect(await b.repo.getSetting('deviceId')).toBe('computer');
  });

  it.each([7, 21, 99, 1234])(
    'dopo operazioni a caso su tre dispositivi l’archivio è identico ovunque (seme %i)',
    async (start) => {
      let seed = start;
      const rnd = (k: number) => (seed = (seed * 48271) % 2147483647) % k;
      const c = await device(s.remoto, 'tablet');
      const all = [a, b, c];
      const words = ['火锅', '学生', '书', '水', '山'];
      for (let i = 0; i < 90; i++) {
        const d = all[rnd(3)];
        tick(rnd(600) + 1);
        const list = (await d.db.lemmas.toArray()).sort((x, y) =>
          x.id.localeCompare(y.id),
        );
        const l = list.length ? list[rnd(list.length)] : null;
        const op = rnd(8);
        if (op === 0 || !l) {
          const zh = words[rnd(words.length)];
          if (!list.some((x) => x.simplified === zh))
            await d.repo.createLemma(input(zh, { tags: [`t${rnd(3)}`] }));
        } else if (op === 1)
          await d.repo.updateLemma(l.id, input(l.simplified, { notes: `n${i}` }));
        else if (op === 2) await d.repo.setArchived(l.id, !l.archived);
        else if (op === 3) await d.sync();
        else if (op === 4) {
          const last = await d.db.reviews.orderBy('answeredAt').last();
          if (last) await d.repo.undoReview(last.id);
        } else await answer(d, l.id, (rnd(4) + 1) as Rating);
      }
      for (let i = 0; i < 4; i++) for (const d of all) await d.sync();
      expect(await content(b)).toEqual(await content(a));
      expect(await content(c)).toEqual(await content(a));
      for (const st of await a.db.srsStates.toArray()) {
        const mine = await a.db.reviews.where('lemmaId').equals(st.lemmaId).toArray();
        expect(st.reps).toBe(mine.length);
      }
      expect((await a.sync()).inviate).toBe(0);
    },
    30_000,
  );

  describe('mascotte, monete e obiettivi', () => {
    const plan = (kind: 'grammar' | 'reading') => async (f: GoalFacts) => ({
      day: f.day,
      due: 0,
      reviewed: 0,
      reviewLimit: 0,
      newWaiting: 0,
      introduced: 0,
      newLimit: 0,
      metWords: 0,
      matching: false,
      competencies: [],
      available: { listening: 0, recall: 0, pinyin: 0, writing: 0, cloze: 0 },
      quality: f.quality,
      previous: f.previous,
      grammarReady: kind === 'grammar',
      readingReady: kind === 'reading',
    });
    const pondOf = async (d: Device) =>
      JSON.stringify([
        sortKeys(await d.db.mascots.toArray()),
        sortKeys(await d.db.coinMoves.toArray()),
        sortKeys(await d.db.dailyPlans.toArray()),
      ]);

    it('attivati tutti e due senza rete: una nascita, un regalo, un piano, 25 monete per gli obiettivi', async () => {
      const { remoto, rows } = server();
      const a = await device(remoto, 'A');
      const b = await device(remoto, 'B');
      await a.repo.pond.activate({ level: 1, name: 'Prima' });
      await a.repo.pond.openGoals(plan('grammar'));
      tick(5);
      await b.repo.pond.activate({ level: 3, name: 'Seconda' });
      await b.repo.pond.openGoals(plan('reading'));
      tick(5);
      await a.repo.recordGrammarReview({
        structureId: 'ba',
        rating: 3,
        responseMs: 1,
        outcome: { steps: [], errors: [] },
      });
      await b.repo.pond.markTextRead('t');
      await a.repo.pond.settle();
      await b.repo.pond.settle();
      await a.repo.pond.buy('cappello_bambu');
      await b.repo.pond.buy('cappello_bambu');
      // Prima arriva la più giovane: la più vecchia vince lo stesso.
      await b.sync();
      await a.sync();
      await b.sync();
      await a.sync();
      await a.repo.pond.settle();
      await b.repo.pond.settle();
      expect(await pondOf(a)).toBe(await pondOf(b));
      const s = (await a.repo.pond.state())!;
      const today = dayKey(now());
      expect(s.current).toMatchObject({ name: 'Prima', level: 1 });
      expect((await a.repo.pond.goals())!.goals.map((g) => g.goal.kind)).toEqual([
        'grammar',
      ]);
      expect(s.moves.map((m) => m.id).sort()).toEqual([
        'acquisto:cappello_bambu',
        'benvenuto',
        `obiettivi:${today}`,
        `obiettivo:${today}:1`,
      ]);
      expect(s.balance).toBe(45);
      expect([...rows.values()].filter((r) => r.eliminato)).toEqual([]);
    });

    it('acquisti diversi senza rete oltre il saldo: gli oggetti restano, il saldo è zero', async () => {
      const { remoto } = server();
      const a = await device(remoto, 'A');
      const b = await device(remoto, 'B');
      await a.repo.pond.activate({ level: 1 });
      await a.sync();
      await b.sync();
      await a.repo.pond.buy('cappello_bambu');
      await b.repo.pond.buy('fiore_pesco');
      await a.sync();
      await b.sync();
      await a.sync();
      const s = (await a.repo.pond.state())!;
      expect([...s.owned].sort()).toEqual(['cappello_bambu', 'fiore_pesco']);
      expect(s.balance).toBe(0);
      expect(await pondOf(a)).toBe(await pondOf(b));
    });

    it('un dispositivo con la versione di prima non le conosce: le segnala sparite, ma qui restano', async () => {
      const { remoto, rows } = server();
      const a = await device(remoto, 'A');
      await a.repo.pond.activate({ level: 1 });
      await a.repo.pond.openGoals(plan('grammar'));
      await a.sync();
      tick();
      const known = [...rows.values()].filter((r) =>
        ['mascots', 'coinMoves', 'dailyPlans'].includes(r.tabella),
      );
      expect(known).toHaveLength(3);
      const aggiornato = now().toISOString();
      await remoto.invia(
        known.map((r) => ({ ...r, eliminato: true, dati: null, aggiornato })),
      );
      await a.sync();
      expect((await a.repo.pond.state())?.balance).toBe(100);
      // Il giro dopo rimette tutto sul server, e un dispositivo aggiornato lo riceve.
      await a.sync();
      const b = await device(remoto, 'B');
      await b.sync();
      expect(await pondOf(b)).toBe(await pondOf(a));
    });
  });
});
