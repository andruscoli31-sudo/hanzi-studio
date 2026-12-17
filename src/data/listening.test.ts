// Test dell'ascolto nel repository (fase 7b): metadati obbligatori, limite di spazio, audio delle frasi, esito del dettato.
// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { HanziDb } from './db';
import { DexieArchiveRepository } from './dexieRepository';
import { AudioQuotaError } from './repository';
import type { AudioFile } from './repository';
import { SETTING_AUDIO_MAX_MB } from './settingKeys';

let repo: DexieArchiveRepository;
let n = 0;

beforeEach(async () => {
  repo = new DexieArchiveRepository(new HanziDb(`test-listening-${++n}`), '0.7.2');
  await repo.init();
});

const lemma = () =>
  repo.createLemma({
    simplified: '你好',
    pinyin: 'ni3 hao3',
    meaningsIt: ['ciao'],
    meaningsEn: [],
    partOfSpeech: null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [],
  });

const file = (over: Partial<AudioFile> = {}): AudioFile => ({
  name: 'tono.wav',
  type: 'audio/wav',
  size: 4,
  blob: new Blob(['RIFF']),
  meta: { source: 'test sintetico', license: 'own' },
  ...over,
});

describe('audio con metadati', () => {
  it('senza fonte o licenza il file non si importa', async () => {
    const l = await lemma();
    await expect(
      repo.addAudio(l.id, file({ meta: { source: '', license: 'own' } })),
    ).rejects.toThrow('listening.errors.source');
    await expect(
      repo.addAudio(l.id, file({ meta: { source: 'x', license: 'cc-by' } })),
    ).rejects.toThrow('listening.errors.speaker');
    expect(await repo.listAudio(l.id)).toEqual([]);
  });

  it('salva fonte, licenza e parlante; l’audio rende il lemma disponibile per l’ascolto', async () => {
    const l = await lemma();
    const a = await repo.addAudio(
      l.id,
      file({ meta: { source: 'Common Voice', license: 'cc-by-nc', speaker: 'Li' } }),
    );
    expect(a).toMatchObject({
      source: 'Common Voice',
      license: 'cc-by-nc',
      speaker: 'Li',
    });
    expect([...(await repo.loadStudyData()).audioLemmaIds]).toEqual([l.id]);
    expect((await repo.listEvents(a.id))[0].payload).toMatchObject({
      license: 'cc-by-nc',
    });
  });

  it('rifiuta i file oltre il limite di spazio', async () => {
    const l = await lemma();
    await repo.setSetting(SETTING_AUDIO_MAX_MB, 10);
    const big = 4 * 1024 * 1024;
    await repo.addAudio(l.id, file({ size: big }));
    await repo.addAudio(l.id, file({ size: big }));
    await expect(repo.addAudio(l.id, file({ size: big }))).rejects.toBeInstanceOf(
      AudioQuotaError,
    );
    expect(await repo.audioUsage()).toMatchObject({
      count: 2,
      usedBytes: 2 * big,
      limitMb: 10,
    });
  });

  it('audio di una frase: legato alla frase, cancellato con la frase', async () => {
    const l = await lemma();
    const ex = await repo.addExample({
      lemmaIds: [l.id],
      chinese: '你好，老师！',
      pinyin: 'ni3 hao3',
      translationIt: 'Buongiorno',
    });
    const a = await repo.addAudio(l.id, file({ exampleId: ex.id }));
    expect(a.exampleId).toBe(ex.id);
    await expect(repo.addAudio(l.id, file({ exampleId: 'nessuna' }))).rejects.toThrow();
    await repo.deleteExample(ex.id);
    expect(await repo.listAudio(l.id)).toEqual([]);
  });

  it('l’esito del dettato va nella risposta di ascolto', async () => {
    const l = await lemma();
    const { review } = await repo.recordReview({
      lemmaId: l.id,
      competency: 'listening',
      rating: 1,
      responseMs: 10,
      sessionId: null,
      listening: {
        kind: 'dictation',
        target: 'word',
        answer: 'ni2 hao3',
        correct: false,
        errorKind: 'tone',
        rate: 0.8,
        plays: 2,
      },
    });
    expect((await repo.db.reviews.get(review.id))?.listening?.errorKind).toBe('tone');
  });
});
