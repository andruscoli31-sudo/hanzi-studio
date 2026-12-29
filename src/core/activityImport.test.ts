// Test dell'importazione dei contenuti dell'AI: esempio delle istruzioni, riparazioni, errori spiegati, reimportazione.
import { describe, expect, it } from 'vitest';
import type { ActivityProgress, TutorActivity } from './activities';
import { emptyProgress } from './activities';
import {
  IMPORT_SCHEMA,
  messageForAi,
  planActivities,
  readTutorImport,
} from './activityImport';
import { parseLooseJson } from './looseJson';
import { TUTOR_EXAMPLE, buildTutorPrompt } from './tutorPrompt';

const example = () => structuredClone(TUTOR_EXAMPLE);
const asText = (v: unknown) => JSON.stringify(v, null, 2);
const opts = { today: '2026-03-09', now: '2026-03-09T20:00:00.000Z' };
const none = new Map<string, ActivityProgress>();

describe('istruzioni per l’AI', () => {
  it('contengono un esempio che supera i controlli dell’app', () => {
    const prompt = buildTutorPrompt({ day: '2026-03-10', length: 'normal' });
    const block = /```json\n([\s\S]*?)```/.exec(prompt)![1];
    const res = readTutorImport(block);
    expect(res.problems).toEqual([]);
    expect(res.repairs).toEqual([]);
    expect(res.activities).toHaveLength(1);
    expect(res.activities[0]).toMatchObject({
      kind: 'reading',
      day: '2026-03-10',
      ai: 'nome della tua AI',
    });
  });

  it('allegano il resoconto e i titoli recenti solo se ci sono', () => {
    const base = { day: '2026-03-10', length: 'long' } as const;
    expect(buildTutorPrompt(base)).not.toContain('## Resoconto');
    const full = buildTutorPrompt({
      ...base,
      report: '# Resoconto di prova',
      recentTitles: ['In treno'],
    });
    expect(full).toContain('# Resoconto di prova');
    expect(full).toContain('scegli altro: In treno');
  });
});

describe('lettura tollerante', () => {
  it('ignora il testo attorno al blocco', () => {
    const res = readTutorImport(
      `Ecco il materiale!\n\`\`\`json\n${asText(example())}\n\`\`\`\nBuono studio {ciao}!`,
    );
    expect(res.activities).toHaveLength(1);
    expect(res.repairs).toContain('textAround');
  });

  it('ripara virgole, commenti, virgolette curve e a capo, senza cambiare i testi', () => {
    const res = parseLooseJson(
      '{“a”: “uno”, // nota\n "b": ["x", "y",], "c": "prima\nseconda", "d": "l\\\'ora",}',
    );
    expect(res).toMatchObject({
      ok: true,
      values: [{ a: 'uno', b: ['x', 'y'], c: 'prima\nseconda', d: "l'ora" }],
    });
  });

  it('ripara le virgolette dritte dentro un testo', () => {
    const res = parseLooseJson('{"zh": "他说"你好"。", "it": "Dice "ciao", poi va."}');
    expect(res).toMatchObject({
      ok: true,
      values: [{ zh: '他说"你好"。', it: 'Dice "ciao", poi va.' }],
    });
  });

  it('lascia stare il cinese tra virgolette curve', () => {
    const text = '{"zh": "他说：“你好，再见。”"}';
    expect(parseLooseJson(text)).toEqual({
      ok: true,
      values: [JSON.parse(text)],
      repairs: [],
    });
  });

  it('chiude le parentesi mancanti ma rifiuta un testo interrotto a metà', () => {
    const whole = JSON.stringify(example());
    const closed = readTutorImport(whole.slice(0, -3));
    expect(closed.activities).toHaveLength(1);
    expect(closed.repairs).toContain('closed');
    const cut = readTutorImport(whole.slice(0, whole.length - 60));
    expect(cut.activities).toEqual([]);
    expect(cut.problems[0].code).toBe('cut');
  });

  it('senza JSON lo dice', () => {
    expect(readTutorImport('Certo, ecco un testo.').problems[0].code).toBe('noJson');
  });

  it('accetta ancora la versione 1', () => {
    const res = readTutorImport(
      asText({
        schema: 'hanzi-studio/import@1',
        items: [
          { kind: 'sentence', id: 's1', zh: '你好', pinyin: 'nǐ hǎo', it: 'ciao' },
          { kind: 'boh', id: 'x' },
        ],
      }),
    );
    expect(res.items.accepted).toHaveLength(1);
    expect(res.problems).toMatchObject([{ code: 'item', n: 2 }]);
  });
});

describe('controlli', () => {
  const broken = (change: (a: Record<string, never>) => void) => {
    const e = example();
    change(e.activities[0] as never);
    return readTutorImport(asText(e));
  };

  it.each([
    ['badKind', (a: never) => ((a as { kind: string }).kind = 'poema')],
    ['noQuestions', (a: never) => ((a as { questions: unknown[] }).questions = [])],
    ['noLines', (a: never) => ((a as { sentences: unknown[] }).sentences = [])],
    [
      'noPinyin',
      (a: never) => ((a as { sentences: { pinyin: string }[] }).sentences[1].pinyin = ''),
    ],
    [
      'badAnswer',
      (a: never) => ((a as { questions: { answer: unknown }[] }).questions[0].answer = 1),
    ],
    [
      'noReason',
      (a: never) =>
        ((a as { questions: { reason?: string }[] }).questions[1].reason = ''),
    ],
  ])('rifiuta l’attività e spiega: %s', (code, change) => {
    const res = broken(change as never);
    expect(res.activities).toEqual([]);
    expect(res.problems.map((p) => p.code)).toEqual([code]);
    const message = messageForAi(res.problems);
    expect(message).toContain('activities[0].');
    expect(message).toContain(IMPORT_SCHEMA);
  });

  it('un dialogo senza chi parla non entra', () => {
    const res = broken((a) => ((a as unknown as { kind: string }).kind = 'dialogue'));
    expect(res.problems.map((p) => p.code)).toEqual(['noSpeakers']);
  });

  it('un’attività sbagliata non ferma le altre', () => {
    const e = example();
    e.activities.push({ ...e.activities[0], id: 'altra', kind: 'poema' });
    const res = readTutorImport(asText(e));
    expect(res.activities).toHaveLength(1);
    expect(res.problems).toHaveLength(1);
  });

  it('mescola le opzioni in modo stabile e conserva la risposta giusta', () => {
    const [a] = readTutorImport(asText(example())).activities;
    const [b] = readTutorImport(asText(example())).activities;
    expect(a).toEqual(b);
    const q = a.questions[0];
    expect(q.type === 'choice' && q.options[q.answer].text).toBe(
      'I posti erano tutti occupati',
    );
  });

  it('i testi restano testo, anche con marcatori HTML', () => {
    const e = example();
    e.activities[0].intro = '<img src=x onerror=alert(1)>';
    expect(readTutorImport(asText(e)).activities[0].intro).toBe(
      '<img src=x onerror=alert(1)>',
    );
  });
});

describe('reimportazione', () => {
  const read = (e = example()) => readTutorImport(asText(e)).activities;
  const first = (): TutorActivity => planActivities(read(), [], none, opts)[0].activity;

  it('la stessa risposta due volte non crea doppioni', () => {
    const old = first();
    expect(planActivities(read(), [old], none, opts)).toEqual([
      { outcome: 'same', activity: old },
    ]);
    const other = example();
    other.activities[0].id = 'un-altro-id';
    expect(planActivities(read(other), [old], none, opts)[0].activity.id).toBe(old.id);
  });

  it('un id riusato per un testo diverso non cancella il precedente', () => {
    const old = first();
    const e = example();
    Object.assign(e.activities[0], {
      title: { zh: '火车', pinyin: 'huǒchē', it: 'In treno' },
      sentences: [
        { zh: '火车开了。', pinyin: 'huǒchē kāi le.', it: 'Il treno è partito.' },
      ],
    });
    const [plan] = planActivities(read(e), [old], none, opts);
    expect(plan.outcome).toBe('new');
    expect(plan.activity.id).not.toBe(old.id);
    expect(planActivities(read(e), [old, plan.activity], none, opts)[0].outcome).toBe(
      'same',
    );
  });

  it('una correzione aggiorna il testo ma non le domande già risposte', () => {
    const old = first();
    const progress = new Map([
      [
        old.id,
        {
          ...emptyProgress(old.id, opts.now),
          answers: [
            { questionId: 'q1', choice: 0, correct: false, ms: 1, answeredAt: opts.now },
          ],
        },
      ],
    ]);
    const e = example();
    e.activities[0].intro = 'Nuova introduzione.';
    e.activities[0].questions[0].it = 'Domanda cambiata?';
    e.activities[0].questions[1].it = 'Frase cambiata.';
    const [plan] = planActivities(read(e), [old], progress, opts);
    expect(plan.outcome).toBe('updated');
    expect(plan.activity.intro).toBe('Nuova introduzione.');
    expect(plan.activity.questions[0]).toEqual(old.questions[0]);
    expect(plan.activity.questions[1].it).toBe('Frase cambiata.');
  });

  it('senza giorno o con un giorno passato vale da oggi', () => {
    const e = example();
    e.activities[0].day = '2020-01-01';
    expect(planActivities(read(e), [], none, opts)[0].activity.day).toBe(opts.today);
    expect(first().day).toBe('2026-03-10');
  });
});
