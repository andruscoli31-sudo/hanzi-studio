// Test dell'importazione della risposta IA: lettura del JSON, controllo degli elementi, smistamento per sezione.
import { describe, expect, it } from 'vitest';
import { AI_IMPORT_SCHEMA, parseAiImport, planAiImport } from './aiImport';

const env = (items: unknown[]) =>
  '```json\n' + JSON.stringify({ schema: AI_IMPORT_SCHEMA, items }) + '\n```';

describe('parseAiImport', () => {
  it('legge il JSON anche dentro un blocco markdown', () => {
    const r = parseAiImport(env([]));
    expect(r).toEqual({ ok: true, items: [] });
  });

  it('segnala testo senza JSON, JSON rotto, schema sbagliato e items mancanti', () => {
    expect(parseAiImport('ciao')).toEqual({ ok: false, error: 'noJson' });
    expect(parseAiImport('{ rotto }')).toEqual({ ok: false, error: 'badJson' });
    expect(parseAiImport('{"schema":"altro","items":[]}')).toEqual({
      ok: false,
      error: 'badSchema',
    });
    expect(parseAiImport(`{"schema":"${AI_IMPORT_SCHEMA}"}`)).toEqual({
      ok: false,
      error: 'noItems',
    });
  });
});

describe('planAiImport', () => {
  it('smista ogni tipo nella sua sezione e rifiuta gli elementi non validi con il motivo', () => {
    const items = [
      {
        kind: 'sentence',
        id: 's1',
        zh: '我们去公园。',
        pinyin: 'wǒmen qù gōngyuán.',
        it: 'Andiamo al parco.',
      },
      {
        kind: 'etymology',
        id: 'e1',
        character: '休',
        pinyin: 'xiū',
        body: {
          it: 'Persona appoggiata a un albero.',
          en: 'A person leaning on a tree.',
        },
      },
      { kind: 'curiosity', id: 'c1', title: 'Fatto', body: { it: 'Curiosità.' } },
      {
        kind: 'exercise',
        id: 'x1',
        exerciseType: 'multipleChoice',
        question: 'Scegli',
        options: ['a', 'b'],
        answer: 'c',
      },
      {
        kind: 'exercise',
        id: 'x2',
        exerciseType: 'multipleChoice',
        question: 'Scegli',
        options: ['a', 'b'],
        answer: 'b',
        explanation: { it: 'ok' },
      },
      { kind: 'sconosciuto', id: 'z' },
      {
        kind: 'lemma',
        id: 'l1',
        simplified: '公园',
        pinyin: 'gōngyuán',
        meaningsIt: ['parco'],
      },
    ];
    const plan = planAiImport(items);
    expect(plan.counts).toEqual({
      sentences: 1,
      etymology: 1,
      curiosities: 1,
      exercises: 1,
      words: 1,
    });
    expect(plan.rejected).toEqual([
      { index: 3, kind: 'exercise', reason: 'answerNotInOptions' },
      { index: 5, kind: 'sconosciuto', reason: 'unknownKind' },
    ]);
  });

  it('rifiuta id non validi e frasi senza cinese', () => {
    const plan = planAiImport([
      { kind: 'sentence', id: 'ok id', zh: '你好', pinyin: 'nǐ hǎo', it: 'Ciao' },
      { kind: 'sentence', id: 's2', zh: 'ciao', pinyin: 'ciao', it: 'Ciao' },
    ]);
    expect(plan.rejected.map((r) => r.reason)).toEqual(['badId', 'missingSentence']);
  });
});
