// Aiuto per i test end-to-end: inserisce lemmi, frasi e stati di ripasso direttamente in IndexedDB.
import type { Page } from '@playwright/test';

export interface SeedOptions {
  /** Numero di lemmi da creare. */
  lemmas: number;
  /** Per i primi N lemmi crea gli stati di ripasso (già scaduti) per queste modalità. */
  withStates?: {
    count: number;
    competencies: string[];
    dueOffsetMs?: number;
    /** Se presente, le scadenze si distribuiscono da -N a +N giorni (circa metà scadute). */
    spreadDays?: number;
  };
  /** Per i primi N lemmi crea una frase d'esempio che contiene la parola. */
  examples?: number;
  /** Aggiunta automatica delle parole HSK: spenta di norma, così i conteggi dei test non cambiano da soli. */
  hskAutoAdd?: boolean;
  /** Accoppiamenti nel ripasso: spenti di norma nei test, così le sequenze di carte restano prevedibili. */
  matching?: boolean;
  /** Lascia la mascotte da attivare, così compare la leggenda. Di norma è già attiva, da avannotto e senza monete. */
  legend?: boolean;
  /** Altre impostazioni dell'archivio (chiave → valore). */
  settings?: Record<string, unknown>;
}

/** L'app crea il database da sola: aprirlo prima dal test ne creerebbe uno vuoto al suo posto. */
export async function waitForArchive(page: Page): Promise<void> {
  await page.waitForFunction(async () =>
    (await indexedDB.databases()).some(
      (d) => d.name === 'hanzi-studio' && (d.version ?? 0) >= 120,
    ),
  );
}

/** Apre l'app (crea il database), inserisce i dati e ricarica la pagina. */
export async function seed(page: Page, options: SeedOptions): Promise<void> {
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await waitForArchive(page);
  await page.evaluate(async (o) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    // L'app apre la giornata da sola all'avvio: si aspetta quella riga e la si toglie,
    // così la giornata riparte con le impostazioni e le scadute inserite qui.
    const days = () =>
      new Promise<number>((resolve, reject) => {
        const r = db.transaction('days').objectStore('days').count();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    for (let i = 0; i < 60 && (await days()) === 0; i++)
      await new Promise((r) => setTimeout(r, 50));
    const tx = db.transaction(
      ['lemmas', 'srsStates', 'examples', 'settings', 'days', 'dailyPlans', 'mascots'],
      'readwrite',
    );
    tx.objectStore('days').clear();
    // Anche gli obiettivi del giorno rinascono da ciò che si inserisce qui.
    tx.objectStore('dailyPlans').clear();
    tx.objectStore('settings').put({ key: 'hsk.autoAdd', value: o.hskAutoAdd === true });
    tx.objectStore('settings').put({ key: 'srs.matching', value: o.matching === true });
    for (const [key, value] of Object.entries(o.settings ?? {}))
      tx.objectStore('settings').put({ key, value });
    const now = Date.now();
    if (!o.legend)
      tx.objectStore('mascots').put({
        id: '1',
        generation: 1,
        name: 'Xiǎolǐ',
        nameAt: new Date(now).toISOString(),
        level: 1,
        levelAt: new Date(now).toISOString(),
        activatedAt: new Date(now).toISOString(),
        // Le parole inserite qui erano già note: non fanno crescere la carpa.
        baseline: Array.from({ length: o.lemmas }, (_, i) =>
          String.fromCodePoint(0x4e00 + i),
        ).sort(),
        best: 0,
        words: 0,
        reached: { fry: { at: new Date(now).toISOString(), source: 'study' } },
        celebrated: ['fry'],
      });
    const iso = (ms: number) => new Date(ms).toISOString();
    const pin = ['shū', 'rén', 'dà', 'xiǎo', 'shuǐ', 'huǒ', 'shān', 'mù', 'kǒu', 'rì'];
    for (let i = 0; i < o.lemmas; i++) {
      const id = `lemma-${String(i).padStart(5, '0')}`;
      // Caratteri distinti per ogni lemma: un carattere del blocco CJK + un numero in cifre cinesi.
      const simplified = String.fromCodePoint(0x4e00 + i);
      tx.objectStore('lemmas').put({
        id,
        simplified,
        pinyin: pin[i % pin.length],
        pinyinNumeric: `${pin[i % pin.length]}${i}`,
        pinyinPlain: `p${i}`,
        meaningsIt: [`significato ${i}`],
        meaningsEn: [],
        partOfSpeech: null,
        hskLevel: ((i % 6) + 1) as number,
        notes: '',
        categoryId: null,
        createdAt: iso(now - 1000 * (o.lemmas - i) - 86_400_000 * 10),
        updatedAt: iso(now - 86_400_000 * 10),
        archived: false,
      });
      if (o.examples && i < o.examples) {
        tx.objectStore('examples').put({
          id: `ex-${i}`,
          lemmaIds: [id],
          chinese: `我看见${simplified}。`,
          pinyin: `wǒ kànjiàn ${pin[i % pin.length]}.`,
          translationIt: `Frase d'esempio ${i}.`,
          createdAt: iso(now),
        });
      }
      if (o.withStates && i < o.withStates.count) {
        for (const competency of o.withStates.competencies) {
          tx.objectStore('srsStates').put({
            id: `${id}:${competency}`,
            lemmaId: id,
            competency,
            due: iso(
              o.withStates.spreadDays
                ? now +
                    ((i % (2 * o.withStates.spreadDays + 1)) - o.withStates.spreadDays) *
                      86_400_000
                : now + (o.withStates.dueOffsetMs ?? -3_600_000) - i * 1000,
            ),
            stability: 12,
            difficulty: 5,
            reps: 3,
            lapses: 0,
            state: 2,
            lastReview: iso(now - 86_400_000 * 5),
            paramsVersion: 'fsrs6-default-nofuzz-1',
            learningSteps: 0,
            scheduledDays: 5,
            elapsedDays: 5,
            createdAt: iso(now - 86_400_000 * 20),
            updatedAt: iso(now - 86_400_000 * 5),
          });
        }
      }
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, options);
  await page.reload();
  await page.getByRole('heading', { level: 1 }).waitFor();
}

/** Scrive impostazioni (chiave, valore) nella tabella `settings` e ricarica l'app. */
async function putSettings(page: Page, entries: [string, boolean][]): Promise<void> {
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await waitForArchive(page);
  await page.evaluate(async (list) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('hanzi-studio');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('settings', 'readwrite');
      for (const [key, value] of list) tx.objectStore('settings').put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, entries);
}

/** Spegne l'aggiunta automatica delle parole HSK per i test che partono da un archivio vuoto e contano i lemmi. */
export async function disableHskAutoAdd(page: Page): Promise<void> {
  await putSettings(page, [['hsk.autoAdd', false]]);
}

/** Spegne gli accoppiamenti (acceso di default dalla fase 8): un giro conta più carte in una volta sola. */
export async function disableMatching(page: Page): Promise<void> {
  await putSettings(page, [['srs.matching', false]]);
}
