// Test della sessione di ripasso: giro con un tocco, voto da tastiera uguale allo swipe, annullamento, salvataggio in sottofondo.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { DataProvider } from '../../app/DataContext';
import { PreferencesProvider } from '../../app/PreferencesProvider';
import type { DataServices } from '../../data';
import { HanziDb } from '../../data/db';
import { DexieArchiveRepository } from '../../data/dexieRepository';
import { DEFAULT_SWIPE_MAP } from '../../core/gesture';
import type { Lemma, Rating } from '../../core/model';
import { readStudySettings } from '../../core/studySettings';
import type { QueueItem, StudyData } from '../../core/studyQueue';
import { StudyRunner } from './StudyRunner';

let n = 0;
let repo: DexieArchiveRepository;

const settings = readStudySettings(() => undefined, false);

async function setup(
  over: { repoPatch?: (r: DexieArchiveRepository) => void; delays?: number[] } = {},
) {
  repo = new DexieArchiveRepository(new HanziDb(`test-runner-${++n}`), '0.8.0');
  await repo.init();
  const lemmas: Lemma[] = [];
  for (const c of ['书', '水', '山', '火', '木', '口']) {
    lemmas.push(
      await repo.createLemma({
        simplified: c,
        pinyin: 'shu1',
        meaningsIt: [`senso ${c}`],
        meaningsEn: [],
        partOfSpeech: null,
        hskLevel: 1,
        notes: '',
        categoryId: null,
        tags: [],
      }),
    );
  }
  over.repoPatch?.(repo);
  const data: StudyData = {
    lemmas,
    states: [],
    reviews: [],
    clozeLemmaIds: new Set(),
    audioLemmaIds: new Set(),
  };
  const queue: QueueItem[] = lemmas
    .slice(0, 4)
    .map(
      (l) => ({ lemmaId: l.id, competency: 'recognition', bucket: 'new' }) as QueueItem,
    );
  const session = await repo.startSession('today', queue.length);
  const services = { repo, backup: {} } as unknown as DataServices;
  render(
    <MemoryRouter>
      <PreferencesProvider>
        <DataProvider services={services}>
          <StudyRunner
            repo={repo}
            data={data}
            settings={settings}
            session={session}
            initialQueue={queue}
            onRestart={() => undefined}
            saveRetryDelaysMs={over.delays ?? [0, 0]}
          />
        </DataProvider>
      </PreferencesProvider>
    </MemoryRouter>,
  );
  await screen.findByText(/Tocca la carta per girarla/);
  // Lascia registrare i gestori di tastiera e di swipe, che si aggiornano dopo il disegno.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
  return { lemmas, queue, session };
}

const progress = () => document.querySelector('.session__progress')!.textContent ?? '';
const card = () => document.querySelector('.session__card') as HTMLElement;
const currentLemma = () =>
  document.querySelector('.exercise')!.getAttribute('data-lemma') as string;

/** Evento di puntatore con le coordinate (jsdom non ha PointerEvent: un MouseEvent con quel nome basta). */
const pointer = (type: string, target: EventTarget, x: number, y: number) =>
  act(() => {
    target.dispatchEvent(
      new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }),
    );
  });

async function swipe(dx: number, dy: number) {
  pointer('pointerdown', card(), 200, 200);
  pointer('pointerup', window, 200 + dx, 200 + dy);
}

const ratings = async () =>
  (await repo.db.reviews.orderBy('answeredAt').toArray()).map((r) => r.rating);

beforeEach(() => {
  localStorage.clear();
});

describe('StudyRunner: giro, voto, carta successiva', () => {
  it('un solo tocco sulla carta la gira e non c’è più il pulsante visibile «Mostra»', async () => {
    await setup();
    expect(document.querySelector('.exercise__back')).toBeNull();
    // Resta solo un pulsante per i lettori di schermo.
    expect(screen.getByRole('button', { name: 'Mostra la risposta' }).className).toBe(
      'sr-only',
    );
    fireEvent.click(document.querySelector('.exercise__prompt')!);
    await waitFor(() => expect(document.querySelector('.exercise__back')).not.toBeNull());
  });

  it('mostra la pillola della competenza dentro la carta, senza riga sopra', async () => {
    await setup();
    const section = document.querySelector('section.session') as HTMLElement;
    const mode = section.dataset.mode;
    expect([
      'recognition',
      'production',
      'pinyin',
      'listening',
      'recall',
      'cloze',
      'writing',
    ]).toContain(mode);
    const pill = await waitFor(() => {
      const el = document.querySelector('.session__pill');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    expect(pill.textContent?.length).toBeGreaterThan(0);
    // La domanda sta dentro la carta, accanto alla pillola: niente riga sopra.
    expect(document.querySelector('.session__mode')).toBeNull();
    expect(pill.closest('.exercise')).toBeTruthy();
  });

  it('il voto 3 da tastiera mostra subito la carta successiva e scrive in sottofondo', async () => {
    const { lemmas } = await setup();
    const first = currentLemma();
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '3' });
    // Subito dopo il voto (stesso tick): avanzamento e carta nuova senza aspettare IndexedDB.
    await waitFor(() => expect(progress()).toContain('1/'));
    expect(currentLemma()).not.toBe(first);
    expect(lemmas.map((l) => l.id)).toContain(currentLemma());
    await waitFor(async () => expect(await ratings()).toEqual([3]));
  });

  it('Invio gira la carta come lo Spazio', async () => {
    await setup();
    fireEvent.keyDown(window, { key: 'Enter' });
    await screen.findByRole('group', { name: 'Come è andata?' });
  });
});

describe('StudyRunner: tastiera uguale allo swipe', () => {
  const swipes: [Rating, number, number][] = [
    [1, -120, 100],
    [2, -120, -100],
    [3, 120, 100],
    [4, 120, -100],
  ];
  for (const [rating, dx, dy] of swipes) {
    it(`il tasto ${rating} e lo swipe (${dx}, ${dy}) registrano lo stesso voto`, async () => {
      await setup();
      // Prima risposta con la tastiera, seconda con lo swipe: stesso voto.
      fireEvent.keyDown(window, { key: ' ' });
      await screen.findByRole('group', { name: 'Come è andata?' });
      fireEvent.keyDown(window, { key: String(rating) });
      await waitFor(() => expect(progress()).toContain('1/'));
      await new Promise((r) => setTimeout(r, 100)); // oltre il blocco anti doppio tocco (80 ms)
      fireEvent.click(document.querySelector('.exercise__prompt')!);
      await screen.findByRole('group', { name: 'Come è andata?' });
      await swipe(dx, dy);
      await waitFor(() => expect(progress()).toContain('2/'));
      await waitFor(async () => expect(await ratings()).toEqual([rating, rating]));
      expect(DEFAULT_SWIPE_MAP).toEqual({ lb: 1, lt: 2, rb: 3, rt: 4 });
    });
  }

  it('uno swipe sulla carta di riconoscimento non girata vota dal fronte, senza girarla', async () => {
    await setup();
    await swipe(120, 100);
    await waitFor(() => expect(progress()).toContain('1/'));
    expect(await ratings()).toHaveLength(1);
  });

  it('lo swipe dal fronte registra il tempo della sua carta, non quello della carta prima', async () => {
    await setup();
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '3' });
    await waitFor(() => expect(progress()).toContain('1/'));
    await new Promise((r) => setTimeout(r, 400));
    await swipe(120, 100);
    await waitFor(() => expect(progress()).toContain('2/'));
    await waitFor(async () => expect(await repo.db.reviews.count()).toBe(2));
    const [first, second] = await repo.db.reviews.orderBy('answeredAt').toArray();
    expect(second.responseMs).not.toBe(first.responseMs);
    expect(second.responseMs).toBeGreaterThanOrEqual(350);
  });

  it('uno swipe troppo corto non vota', async () => {
    await setup();
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    await swipe(40, 30);
    expect(progress()).toContain('0/');
  });
});

describe('StudyRunner: annullamento', () => {
  it('Backspace annulla l’ultimo voto: la stessa carta torna e lo stato si ripristina', async () => {
    await setup();
    const first = currentLemma();
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '4' });
    await waitFor(() => expect(progress()).toContain('1/'));
    fireEvent.keyDown(window, { key: 'Backspace' });
    await waitFor(() => expect(progress()).toContain('0/'));
    await waitFor(() => expect(currentLemma()).toBe(first));
    await waitFor(async () => expect(await repo.db.reviews.count()).toBe(0));
    expect(await repo.db.srsStates.count()).toBe(0);
    const types = (await repo.db.events.toArray()).map((e) => e.type);
    expect(types).toContain('review.undone');
  });

  it('Z annulla come Backspace, anche subito dopo il voto (scrittura ancora in corso)', async () => {
    await setup();
    const first = currentLemma();
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'z' });
    await waitFor(() => expect(progress()).toContain('0/'));
    // La carta annullata si ricostruisce: compare dopo un attimo.
    await waitFor(() => expect(currentLemma()).toBe(first));
    await waitFor(async () => expect(await repo.db.reviews.count()).toBe(0));
    expect(await repo.db.srsStates.count()).toBe(0);
  });

  it('Ctrl+Z funziona ancora', async () => {
    await setup();
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '3' });
    await waitFor(() => expect(progress()).toContain('1/'));
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(progress()).toContain('0/'));
  });
});

describe('StudyRunner: salvataggio in sottofondo', () => {
  it('se la scrittura fallisce avvisa e riprova da sola, senza bloccare la carta successiva', async () => {
    let calls = 0;
    await setup({
      repoPatch: (r) => {
        const original = r.recordReview.bind(r);
        vi.spyOn(r, 'recordReview').mockImplementation(async (input) => {
          calls++;
          if (calls <= 2) throw new Error('disco pieno');
          return original(input);
        });
      },
    });
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '3' });
    // La carta successiva c'è subito, anche se la scrittura è fallita.
    await waitFor(() => expect(progress()).toContain('1/'));
    // Alla fine i tentativi riescono e l'avviso sparisce.
    await waitFor(async () => expect(await ratings()).toEqual([3]));
    await waitFor(() => expect(screen.queryByTestId('save-issue')).toBeNull());
    expect(calls).toBe(3);
  });

  it('se i tentativi finiscono mostra l’avviso con «Riprova a salvare», che salva', async () => {
    let fail = true;
    await setup({
      delays: [0],
      repoPatch: (r) => {
        const original = r.recordReview.bind(r);
        vi.spyOn(r, 'recordReview').mockImplementation(async (input) => {
          if (fail) throw new Error('errore di prova');
          return original(input);
        });
      },
    });
    fireEvent.keyDown(window, { key: ' ' });
    await screen.findByRole('group', { name: 'Come è andata?' });
    fireEvent.keyDown(window, { key: '3' });
    const alert = await screen.findByText(/Non sono riuscito a salvare/);
    expect(alert.textContent).toContain('errore di prova');
    expect(await ratings()).toEqual([]);
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Riprova a salvare' }));
    await waitFor(async () => expect(await ratings()).toEqual([3]));
    await waitFor(() => expect(screen.queryByTestId('save-issue')).toBeNull());
  });
});
