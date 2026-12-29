// Test del resoconto per il tutor: giorni nel fuso dichiarato, retention e quality, ripasso infinito, giornate vuote, istantanea, JSON uguale al Markdown.
// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  REPORT_MIN_SAMPLE,
  addDaysToKey,
  buildDailyReport,
  dayKeyIn,
  measuredTimes,
} from './dailyReport';
import type { DailyReport } from './dailyReport';
import { reportFileName, reportMarkdown } from './dailyReportMarkdown';
import { COMPETENCIES } from './model';
import type { Rating } from './model';
import {
  exampleStudy,
  fakeData,
  fakeHsk,
  fakeLemma,
  fakeOptions,
  fakeReview,
  fakeSession,
  fakeState,
} from '../test/resoconto';

// Lunedì 9 marzo 2026, 12:00 UTC = 13:00 a Roma.
const NOW = '2026-03-09T12:00:00.000Z';
const codes = (r: DailyReport) => r.metadata.warnings.map((w) => w.code);
const jsonOf = (md: string) =>
  JSON.parse(/```json\n([\s\S]*?)\n```/.exec(md)![1]) as DailyReport;
const times = (n: number, rating: Rating, at = '2026-03-09T09:00:00.000Z') =>
  Array.from({ length: n }, () => fakeReview('书', at, rating));

describe('giorni nel fuso dichiarato', () => {
  it('a cavallo di mezzanotte vale il giorno di Roma, non quello UTC', () => {
    const reviews = [
      fakeReview('书', '2026-03-08T22:59:59.000Z', 3), // 23:59:59 dell'8 a Roma
      fakeReview('书', '2026-03-08T23:00:00.000Z', 1), // mezzanotte del 9 a Roma
      fakeReview('书', '2026-03-09T10:00:00.000Z', 4),
    ];
    const data = fakeData({ lemmas: [fakeLemma('书')], reviews });
    const rome = buildDailyReport(data, fakeOptions(NOW));
    expect(rome.today.outcomes.ratings).toEqual({ 1: 1, 2: 0, 3: 0, 4: 1 });
    expect(rome.metadata).toMatchObject({ date: '2026-03-09', timeZone: 'Europe/Rome' });
    expect(rome.currentStreak).toBe(2);
    const utc = buildDailyReport(data, fakeOptions(NOW, { timeZone: 'UTC' }));
    expect(utc.today.outcomes.answers).toBe(1);
    // La parola è nata l'8 a Roma: oggi non è nuova.
    expect(rome.today.newWords.total).toBe(0);
    expect(rome.last7.newWords).toBe(1);
  });

  it('segue l’ora legale: il 30 marzo a Roma comincia alle 22:00 UTC', () => {
    const day = dayKeyIn('Europe/Rome');
    expect(day('2026-03-28T22:59:00.000Z')).toBe('2026-03-28');
    expect(day('2026-03-28T23:00:00.000Z')).toBe('2026-03-29');
    expect(day('2026-03-29T21:59:00.000Z')).toBe('2026-03-29');
    expect(day('2026-03-29T22:00:00.000Z')).toBe('2026-03-30');
    expect(addDaysToKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(day('non è una data')).toBe('');
  });
});

describe('retention e quality', () => {
  it('«Difficile» è ricordato in retention e non in quality', () => {
    const reviews = [...times(4, 1), ...times(6, 2), ...times(8, 3), ...times(2, 4)];
    const r = buildDailyReport(
      fakeData({ lemmas: [fakeLemma('书')], reviews }),
      fakeOptions(NOW),
    );
    expect(r.today.outcomes).toEqual({
      answers: 20,
      words: 1,
      ratings: { 1: 4, 2: 6, 3: 8, 4: 2 },
      remembered: 16,
      wellRemembered: 10,
      retention: 80,
      quality: 50,
      smallSample: false,
    });
    expect(r.today.forgotten).toMatchObject({
      total: 4,
      byCompetency: { recognition: 4, recall: 0 },
    });
    expect(r.last7.outcomes).toMatchObject({ retention: 80, quality: 50 });
  });

  it('nelle finestre niente percentuali sotto le 20 risposte, anche per competenza', () => {
    const reviews = [
      ...times(REPORT_MIN_SAMPLE - 1, 3),
      { ...times(1, 3)[0], competency: 'recall' as const },
    ];
    const r = buildDailyReport(
      fakeData({ lemmas: [fakeLemma('书')], reviews }),
      fakeOptions(NOW),
    );
    expect(r.last30.outcomes.retention).toBe(100);
    expect(r.last30.byCompetency.recognition).toMatchObject({
      answers: 19,
      retention: null,
      quality: null,
      smallSample: true,
    });
    const few = buildDailyReport(
      fakeData({ lemmas: [fakeLemma('书')], reviews: times(3, 3) }),
      fakeOptions(NOW),
    );
    expect(codes(few)).toEqual(
      expect.arrayContaining(['smallSampleToday', 'smallSample7', 'smallSample30']),
    );
    expect(reportMarkdown(few)).toContain('campione piccolo');
  });

  it('livello: vale quello della lista, poi quello della scheda, poi nessuno', () => {
    const lemmas = [
      fakeLemma('书', { hskLevel: 2 }),
      fakeLemma('外', { hskLevel: 8 }),
      fakeLemma('无'),
    ];
    const reviews = lemmas.map((l) => fakeReview(l.id, NOW, 3));
    const r = buildDailyReport(
      fakeData({ lemmas, reviews, hsk: fakeHsk([['书', 3]]) }),
      fakeOptions(NOW),
    );
    expect(r.today.newWords.byLevel).toEqual([
      { level: '3', count: 1 },
      { level: '7-9', count: 1 },
      { level: null, count: 1 },
    ]);
    expect(r.today.byLevel.map((l) => l.level)).toEqual(['3', '7-9', null]);
    expect(codes(r)).toContain('differentLevel');
  });
});

describe('ripasso infinito', () => {
  it('sta solo nella sua sezione, anche quando ha aggiornato lo stato', () => {
    const lemmas = [fakeLemma('书')];
    const both = fakeReview('书', NOW, 1, {
      competency: 'listening',
      audioSource: 'imported',
    });
    const plain = { competency: 'recall' as const, rating: 2, sessionId: null };
    const r = buildDailyReport(
      fakeData({
        lemmas,
        reviews: [...times(2, 3), both],
        extra: [
          {
            at: NOW,
            competency: 'listening',
            rating: 1,
            sessionId: null,
            audioSource: 'imported',
            reviewId: both.id,
          },
          { ...plain, at: NOW },
          { ...plain, at: '2026-03-05T12:00:00.000Z' },
          // Aggiornava lo stato e poi è stata annullata: la risposta non c'è più.
          { ...plain, at: NOW, reviewId: 'annullata' },
        ],
        sessions: [
          fakeSession('x', '2026-03-09T10:00:00.000Z', '2026-03-09T10:20:00.000Z', {
            mode: 'extra',
          }),
        ],
      }),
      fakeOptions(NOW),
    );
    expect(r.today.outcomes).toMatchObject({ answers: 2, ratings: { 1: 0, 3: 2 } });
    expect(r.today.listeningBySource.imported).toBe(0);
    expect(r.today.sessions).toMatchObject({ sessions: 0, studyMinutes: 0 });
    expect(r.last7.outcomes.answers).toBe(2);
    expect(r.last7.activeDays).toBe(1);
    expect(r.weakWords).toEqual([]);
    expect(r.extraReview).toMatchObject({
      today: {
        answers: 2,
        ratings: { 1: 1, 2: 1 },
        studyMinutes: 20,
        listeningBySource: { imported: 1 },
      },
      last7: 3,
      last30: 3,
    });
    expect(reportMarkdown(r)).toContain(
      'Risposte oggi: 2 (voti 1/2/3/4: 1/1/0/0); minuti: 20',
    );
  });
});

describe('giornata senza studio', () => {
  it('resoconto valido con zeri, senza percentuali né NaN', () => {
    const r = buildDailyReport(fakeData(), fakeOptions(NOW));
    expect(r.today.outcomes).toMatchObject({
      answers: 0,
      retention: null,
      quality: null,
    });
    expect(r.today.responseTime).toEqual({ measured: 0, totalMs: 0, medianMs: null });
    expect(r.currentStreak).toBe(0);
    expect(r.last30).toMatchObject({
      activeDays: 0,
      longestStreak: 0,
      newWords: 0,
      studyMinutes: 0,
    });
    const md = reportMarkdown(r);
    expect(md).not.toMatch(/NaN|undefined|Infinity|\d%\s*\|/);
    expect(jsonOf(md)).toEqual(r);
  });
});

describe('sessioni e tempi', () => {
  it('una sessione non chiusa non dà minuti e produce un’avvertenza', () => {
    const r = buildDailyReport(
      fakeData({
        lemmas: [fakeLemma('书')],
        reviews: [fakeReview('书', NOW, 3, { sessionId: 'aperta' })],
        sessions: [
          fakeSession('chiusa', '2026-03-09T08:00:00.000Z', '2026-03-09T08:12:00.000Z'),
          fakeSession('aperta', '2026-03-09T11:00:00.000Z', null, { completedCount: 1 }),
        ],
      }),
      fakeOptions(NOW),
    );
    expect(r.today.sessions).toEqual({
      sessions: 2,
      plannedCards: 20,
      completedCards: 11,
      studyMinutes: 12,
      openSessions: 1,
      answersInOpenSessions: 1,
    });
    expect(r.last7).toMatchObject({ studyMinutes: 12, openSessions: 1 });
    expect(codes(r)).toContain('openSessions');
    expect(reportMarkdown(r)).toContain('Sessioni non chiuse oggi: 1, con 1 risposte.');
  });

  it('un giro di accoppiamento salva lo stesso tempo su ogni risposta: si conta una volta', () => {
    const at = (s: number) => new Date(Date.parse(NOW) + s * 1000).toISOString();
    const of = (s: number, responseMs: number, over = {}) =>
      fakeReview('书', at(s), 3, { sessionId: 's', responseMs, ...over });
    expect(
      measuredTimes([
        of(0, 5000),
        ...[1, 2, 3, 4, 5].map((s) => of(s, 30_000)),
        of(6, 5000),
        of(7, 0),
        of(8, 7000, { legacyId: 'hanzisrs:1' }),
      ]),
    ).toEqual([5000, 30_000, 5000]);
  });
});

describe('scadenze', () => {
  it('adesso, entro oggi, prossimi 7 giorni, oltre 7 giorni di ritardo; archiviate escluse', () => {
    const lemmas = [fakeLemma('书'), fakeLemma('旧', { archived: true })];
    const due = (
      competency: 'recognition' | 'recall' | 'pinyin' | 'cloze' | 'listening',
      at: string,
    ) => fakeState('书', competency, { due: at });
    const r = buildDailyReport(
      fakeData({
        lemmas,
        states: [
          due('recognition', '2026-03-01T12:00:00.000Z'),
          due('listening', '2026-03-09T11:00:00.000Z'), // la parola non ha audio: non proponibile
          due('recall', '2026-03-09T22:59:00.000Z'), // 23:59 a Roma: ancora oggi
          due('pinyin', '2026-03-09T23:00:00.000Z'), // domani a Roma
          due('cloze', '2026-03-17T12:00:00.000Z'), // ottavo giorno: fuori
          fakeState('旧', 'recognition', { due: '2026-03-01T12:00:00.000Z' }),
        ],
      }),
      fakeOptions(NOW),
    );
    expect(r.today.due).toMatchObject({
      now: 2,
      nowNotSchedulable: 1,
      laterToday: 1,
      overdueMoreThan7Days: 1,
    });
    expect(r.today.due.next7Days).toHaveLength(7);
    expect(r.today.due.next7Days[0]).toEqual({ date: '2026-03-10', count: 1 });
    expect(r.today.due.next7Days.slice(1).every((d) => d.count === 0)).toBe(true);
  });

  it('per un giorno passato avverte che le scadenze sono quelle attuali', () => {
    const r = buildDailyReport(fakeData(), fakeOptions(NOW, { date: '2026-03-01' }));
    expect(codes(r)).toContain('pastDate');
    expect(r.metadata.period).toEqual({ from: '2026-01-31', to: '2026-03-01' });
    expect(r.today.due.next7Days[0].date).toBe('2026-03-10');
  });
});

describe('ascolto per fonte', () => {
  it('importato, voce sintetica e sconosciuta separati; la fonte mancante si dichiara', () => {
    const l = { competency: 'listening' as const };
    const r = buildDailyReport(
      fakeData({
        lemmas: [fakeLemma('书')],
        reviews: [
          fakeReview('书', NOW, 3, { ...l, audioSource: 'imported' }),
          fakeReview('书', NOW, 3, { ...l, audioSource: 'imported' }),
          fakeReview('书', NOW, 3, { ...l, audioSource: 'recorded' }),
          fakeReview('书', NOW, 3, { ...l, audioSource: 'tts' }),
          fakeReview('书', NOW, 1, l),
          fakeReview('书', NOW, 3), // non è ascolto
        ],
      }),
      fakeOptions(NOW),
    );
    expect(r.today.listeningBySource).toEqual({
      imported: 2,
      recorded: 1,
      tts: 1,
      unknown: 1,
    });
    expect(codes(r)).toContain('unknownAudioSource');
  });
});

describe('istantanea cumulativa', () => {
  const hsk = fakeHsk([
    ['一', 3],
    ['二', 3],
    ['三', 3],
    ['四', 3],
    ['五', 4],
  ]);
  const r = buildDailyReport(
    fakeData({
      hsk,
      lemmas: [
        fakeLemma('一'),
        fakeLemma('二'),
        fakeLemma('三'), // in archivio, mai studiata
        fakeLemma('五'),
        fakeLemma('外', { hskLevel: 3 }), // fuori lista, livello scritto a mano
      ],
      states: [
        fakeState('一', 'recognition', { stability: 0.5, state: 1 }),
        fakeState('一', 'recall', { stability: 1, state: 3 }),
        fakeState('二', 'recognition', { stability: 21 }),
        fakeState('外', 'recognition', { stability: 200 }),
        ...COMPETENCIES.map((c) => fakeState('五', c, { stability: 180 })),
      ],
    }),
    fakeOptions(NOW),
  );
  const level = (l: string | null) => r.snapshot.levels.find((x) => x.level === l)!;

  it('copertura: lista, introdotte, non introdotte, fuori lista', () => {
    expect(level('3')).toMatchObject({
      listWords: 4,
      introduced: 2,
      notIntroduced: 2,
      notIntroducedInArchive: 1,
      introducedOffList: 1,
    });
    expect(level(null)).toMatchObject({ listWords: null, notIntroduced: null });
    expect(r.snapshot.levels.map((l) => l.level)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7-9',
      null,
    ]);
  });

  it('stati FSRS e fasce di stabilità coerenti, estremo inferiore compreso', () => {
    const [recognition, recall] = level('3').competencies;
    expect(recognition).toMatchObject({
      neverTried: 0,
      learning: 1,
      review: 2,
      relearning: 0,
    });
    expect(recognition.stability).toEqual([1, 0, 0, 1, 0, 1]);
    expect(recall).toMatchObject({ neverTried: 2, relearning: 1 });
    expect(level('3').stability).toEqual([1, 1, 0, 1, 0, 1]);
    for (const l of r.snapshot.levels)
      for (const c of l.competencies)
        expect(c.stability.reduce((a, b) => a + b, 0)).toBe(
          c.new + c.learning + c.review + c.relearning,
        );
  });

  it('padronanza e diamanti', () => {
    expect(level('4')).toMatchObject({ diamonds: 1, mastery: [0, 0, 0, 0, 0] });
    expect(level('3')).toMatchObject({ diamonds: 0, mastery: [3, 0, 0, 0, 0] });
  });
});

describe('punti deboli ed errori', () => {
  it('ordina per dimenticanze recenti, lapse e stabilità; al massimo 20', () => {
    const lemmas = ['甲', '乙', '丙', '丁'].map((z) => fakeLemma(z));
    lemmas.push(...Array.from({ length: 25 }, (_, i) => fakeLemma(`x${i}`)));
    const r = buildDailyReport(
      fakeData({
        lemmas,
        states: [
          fakeState('甲', 'recognition', { lapses: 5, stability: 9 }),
          fakeState('乙', 'recognition', { lapses: 5, stability: 2 }),
          fakeState('丙', 'recognition', { stability: 40 }),
          fakeState('丙', 'recall', {
            stability: 3.14159,
            due: '2026-03-09T23:30:00.000Z',
          }),
          fakeState('丁', 'recognition'), // nessun errore: non è un punto debole
          ...lemmas.slice(4).map((l) => fakeState(l.id, 'pinyin', { lapses: 1 })),
        ],
        reviews: [fakeReview('丙', NOW, 1, { competency: 'recall' })],
      }),
      fakeOptions(NOW),
    );
    expect(r.weakWords).toHaveLength(20);
    expect(r.weakWords.slice(0, 3).map((w) => w.simplified)).toEqual(['丙', '乙', '甲']);
    expect(r.weakWords[0]).toMatchObject({
      weakCompetency: 'recall',
      again30: 1,
      stabilityDays: 3.1,
      due: '2026-03-10',
    });
  });

  it('grammatica: risposte ed errori per struttura, sempre segnata toVerify', () => {
    const answer = (id: string, rating: Rating, errors: ('order' | 'logic')[]) => ({
      id,
      structureId: 'ba',
      rating,
      answeredAt: NOW,
      responseMs: 1,
      previousState: null,
      outcome: { steps: [], errors },
    });
    const r = buildDailyReport(
      fakeData({
        grammarCards: [{ id: 'ba', title: 'Frase | 把', level: 3, verified: false }],
        grammarReviews: [answer('1', 1, ['order', 'logic']), answer('2', 3, [])],
      }),
      fakeOptions(NOW),
    );
    expect(r.today.grammar.structures).toEqual([
      {
        id: 'ba',
        title: 'Frase | 把',
        level: 3,
        verified: false,
        answers: 2,
        errors: 1,
        errorCategories: { order: 1, logic: 1 },
      },
    ]);
    expect(r.today.outcomes.answers).toBe(0);
    expect(reportMarkdown(r)).toContain(
      '| Frase \\| 把 | HSK 3 | toVerify | 2 | 1 | ordine 1, logica 1 |',
    );
  });
});

describe('file finale', () => {
  const { data, options } = exampleStudy();
  // Dati personali che non devono uscire.
  data.lemmas[0] = { ...data.lemmas[0], notes: 'NOTA-PRIVATA' };
  for (const r of data.reviews)
    if (r.production) r.production.answer = 'RISPOSTA-PRIVATA';
  const report = buildDailyReport(data, options);
  const md = reportMarkdown(report);

  it('il JSON è valido, ha schemaVersion 2 e i numeri del Markdown', () => {
    const json = jsonOf(md);
    expect(json.schemaVersion).toBe(2);
    expect(json).toEqual(report);
    const o = json.today.outcomes;
    expect(o.answers).toBeGreaterThan(REPORT_MIN_SAMPLE);
    const text = md.slice(0, md.indexOf('```json'));
    expect(text).toContain(
      `| **Tutte** | ${o.answers} | ${o.ratings[1]} | ${o.ratings[2]} | ${o.ratings[3]} | ${o.ratings[4]} | ${o.retention}% | ${o.quality}% |`,
    );
    expect(text).toContain(`Scadute adesso: ${json.today.due.now},`);
    expect(text).toContain(
      `Minuti di studio (sessioni chiuse): ${json.last7.studyMinutes};`,
    );
    expect(text).toContain(
      `Minuti di studio (sessioni chiuse): ${json.last30.studyMinutes};`,
    );
    const l3 = json.snapshot.levels.find((l) => l.level === '3')!;
    expect(text).toContain(
      `| HSK 3 | ${l3.listWords} | ${l3.introduced} | ${l3.notIntroduced} | ${l3.notIntroducedInArchive} | 0 |`,
    );
    for (const w of json.weakWords)
      expect(text).toContain(`| ${w.simplified} | ${w.pinyin} |`);
    for (const w of json.metadata.warnings) expect(text).toContain(w.message);
  });

  it('parole sbagliate, confusioni, risposte ai contenuti, punti e nota', () => {
    expect(report.today.wrongWords.reduce((n, w) => n + w.times, 0)).toBe(
      report.today.forgotten.total,
    );
    expect(report.confusions.last30[0]).toMatchObject({ count: 1 });
    expect(report.aiActivities![0]).toMatchObject({
      completed: true,
      answers: [
        { given: 'Costa meno', expected: 'Ha perso l’autobus', correct: false },
        { given: 'Falso', correct: true, reason: 'Si dimentica di scendere' },
      ],
    });
    const { total, rows, goal } = report.points!;
    expect(goal).toBe(100);
    expect(rows.reduce((n, x) => n + x.points, 0)).toBe(total);
    expect(md).toContain('> Le parole con 重 mi sembrano tutte uguali.');
    // Il testo scritto dall'AI non esce, solo titolo, domande e risposte.
    expect(md).not.toContain('我忘记下车了');
  });

  it('risposte e nota si tolgono una per una; punti nascosti non escono', () => {
    const without = (include: { answers: boolean; note: string }) => {
      const x = buildDailyReport({ ...data, points: null }, { ...options, include });
      return { x, text: reportMarkdown(x) };
    };
    const a = without({ answers: false, note: 'ciao' });
    expect(a.x).toMatchObject({ aiActivities: null, note: 'ciao', points: null });
    expect(a.text).not.toMatch(/dimentica di|Costa meno|Obiettivo di punti|## Punti\n/);
    const b = without({ answers: true, note: '  ' });
    expect(b.x.note).toBeNull();
    expect(b.text).not.toContain('Nota dello studente');
  });

  it('una nota con titoli o blocchi di codice non rompe il documento', () => {
    const note = '# titolo\n```\n| a |';
    const text = reportMarkdown(
      buildDailyReport(data, { ...options, include: { answers: true, note } }),
    );
    expect(jsonOf(text).note).toBe(note);
    expect(text).toContain('> # titolo\n> ```\n> | a |');
  });

  it('niente note delle schede, risposte degli esercizi o identificativi interni', () => {
    expect(md).not.toMatch(/PRIVATA|parola-\d|risposta-\d|sessione-\d|deviceId/);
  });

  it('nome del file ed esempio in docs/ (si rigenera con «npx vitest run dailyReport -u»)', async () => {
    expect(reportFileName(report.metadata.date)).toBe(
      'hanzi-studio-report-2026-03-30.md',
    );
    await expect(md).toMatchFileSnapshot('../../docs/resoconto-tutor-esempio.md');
  });
});
