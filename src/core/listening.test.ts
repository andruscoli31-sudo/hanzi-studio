// Test dell'ascolto (fase 7b): metadati e licenze, spazio, abbinamento dal nome del file, esercizio, verifica del dettato.
import { describe, expect, it } from 'vitest';
import {
  fitsAudioQuota,
  hasAudioMeta,
  validateAudioFile,
  validateAudioMeta,
  wordAudio,
} from './audio';
import { buildListening } from './exercises';
import { checkDictation, clampRate, guessTarget, listeningKind } from './listening';
import type { Example, Lemma, MediaAsset } from './model';

const lemma = (id: string, simplified: string, pinyinNumeric: string): Lemma => ({
  id,
  simplified,
  pinyin: '',
  pinyinNumeric,
  pinyinPlain: '',
  meaningsIt: [],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: null,
  notes: '',
  categoryId: null,
  createdAt: '',
  updatedAt: '',
  archived: false,
});
const shu = lemma('s', '书', 'shu1');
const nihao = { ...lemma('n', '你好', 'ni3 hao3'), pinyin: 'nǐ hǎo' };
const example: Example = {
  id: 'e1',
  lemmaIds: ['n'],
  chinese: '你好，老师！',
  pinyin: 'nǐ hǎo, lǎoshī!',
  translationIt: 'Buongiorno, professore!',
  createdAt: '',
};
const asset = (over: Partial<MediaAsset> = {}): MediaAsset => ({
  id: 'a',
  lemmaId: 'n',
  kind: 'audio',
  mimeType: 'audio/wav',
  name: 'x.wav',
  size: 10,
  blob: new Blob(['x']),
  createdAt: '',
  source: 'Common Voice',
  license: 'cc0',
  ...over,
});

describe('metadati e file', () => {
  it('fonte e licenza obbligatorie; testo per «altra»; parlante per le licenze con attribuzione', () => {
    expect(validateAudioMeta({ license: 'cc0' })).toBe('listening.errors.source');
    expect(validateAudioMeta({ source: 'CV' })).toBe('listening.errors.license');
    expect(validateAudioMeta({ source: 'CV', license: 'other' })).toBe(
      'listening.errors.licenseText',
    );
    expect(validateAudioMeta({ source: 'CV', license: 'cc-by-nc' })).toBe(
      'listening.errors.speaker',
    );
    expect(validateAudioMeta({ source: 'CV', license: 'cc-by-nc', speaker: 'Li' })).toBe(
      null,
    );
    expect(validateAudioMeta({ source: 'CV', license: 'cc0' })).toBe(null);
    expect(hasAudioMeta({})).toBe(false);
  });

  it('wav ammesso; file vuoti o troppo grandi rifiutati', () => {
    expect(validateAudioFile({ name: 'a.wav', type: 'audio/wav', size: 100 })).toBe(null);
    expect(validateAudioFile({ name: 'a.wav', type: '', size: 0 })).toBe(
      'errors.audioEmpty',
    );
    expect(validateAudioFile({ name: 'a.flac', type: 'audio/flac', size: 1 })).toBe(
      'errors.audioFormat',
    );
    expect(validateAudioFile({ name: 'a.mp3', type: 'audio/mpeg', size: 6e6 })).toBe(
      'errors.audioTooLarge',
    );
  });

  it('limite di spazio', () => {
    expect(fitsAudioQuota(0, 1024 * 1024, 1)).toBe(true);
    expect(fitsAudioQuota(1, 1024 * 1024, 1)).toBe(false);
  });

  it('audio della parola: l’ultimo senza frase e con i metadati', () => {
    const list = [
      asset({ id: '1' }),
      asset({ id: '2', exampleId: 'e1' }),
      asset({ id: '3', license: undefined }),
    ];
    expect(wordAudio(list)?.id).toBe('1');
  });
});

describe('abbinamento dal nome del file', () => {
  it('caratteri, pinyin numerico, testo della frase', () => {
    expect(guessTarget('书.mp3', [shu, nihao], [example])).toEqual({
      kind: 'lemma',
      lemmaId: 's',
    });
    expect(guessTarget('ni3_hao3.wav', [shu, nihao], [example])).toEqual({
      kind: 'lemma',
      lemmaId: 'n',
    });
    expect(guessTarget('你好老师.ogg', [shu, nihao], [example])).toEqual({
      kind: 'example',
      exampleId: 'e1',
    });
    expect(guessTarget('clip_0042.mp3', [shu, nihao], [example])).toBe(null);
  });

  it('nessuna proposta se più lemmi hanno gli stessi caratteri', () => {
    expect(guessTarget('书.mp3', [shu, { ...shu, id: 's2' }], [])).toBe(null);
  });
});

describe('esercizio e velocità', () => {
  it('velocità limitata tra 0,5 e 1,2, come nella vecchia app', () => {
    expect(clampRate(0.3)).toBe(0.5);
    expect(clampRate(0.5)).toBe(0.5);
    expect(clampRate(1.5)).toBe(1.2);
    expect(clampRate(0.94)).toBe(0.9);
  });

  it('alterna scelta e dettato; il dettato usa la frase con audio', () => {
    expect(listeningKind(0)).toBe('choice');
    expect(listeningKind(1)).toBe('dictation');
    const audio = [asset({ id: 'w' }), asset({ id: 'f', exampleId: 'e1' })];
    expect(buildListening(nihao, audio, [example], 0)?.asset?.id).toBe('w');
    const d = buildListening(nihao, audio, [example], 1);
    expect(d).toMatchObject({ kind: 'dictation', sentence: true });
    expect(d?.target.chinese).toBe(example.chinese);
  });

  it('senza audio importato usa la voce sintetica, se c’è; l’audio importato ha la precedenza', () => {
    expect(buildListening(nihao, [], [], 0)).toBeNull();
    expect(buildListening(nihao, [], [], 0, true)).toMatchObject({
      kind: 'choice',
      asset: null,
      target: { chinese: nihao.simplified },
    });
    expect(buildListening(nihao, [], [example], 1, true)?.sentence).toBe(false);
    expect(buildListening(nihao, [], [example], 3, true)?.sentence).toBe(true);
    expect(buildListening(nihao, [asset({ id: 'w' })], [], 0, true)?.asset?.id).toBe('w');
  });

  it('nel dettato di una parola vale anche una parola che suona uguale', () => {
    const target = { chinese: '他', pinyin: 'tā', homophones: ['她'] };
    expect(checkDictation('她', target)).toEqual({ correct: true, mode: 'chinese' });
    expect(checkDictation('大', target).correct).toBe(false);
  });

  it('senza audio della parola si fa il dettato della frase; senza audio, nulla', () => {
    expect(buildListening(nihao, [asset({ exampleId: 'e1' })], [example], 0)?.kind).toBe(
      'dictation',
    );
    expect(buildListening(nihao, [], [example], 0)).toBe(null);
    expect(
      buildListening(nihao, [asset({ needsMetadata: true, license: undefined })], [], 0),
    ).toBe(null);
  });
});

describe('verifica del dettato', () => {
  const word = { chinese: '你好', pinyin: 'nǐ hǎo' };
  it('giusto in caratteri o in pinyin (numeri o accenti, spazi e punteggiatura ignorati)', () => {
    expect(checkDictation('你好', word)).toEqual({ correct: true, mode: 'chinese' });
    expect(checkDictation('ni3hao3', word)).toEqual({ correct: true, mode: 'pinyin' });
    expect(checkDictation('Nǐ hǎo', word)).toEqual({ correct: true, mode: 'pinyin' });
    expect(
      checkDictation('你好老师', { chinese: '你好，老师！', pinyin: 'nǐ hǎo, lǎoshī!' })
        .correct,
    ).toBe(true);
  });

  it('tipologia degli errori', () => {
    expect(checkDictation('', word)).toEqual({ correct: false, errorKind: 'empty' });
    expect(checkDictation('ni2 hao3', word)).toEqual({
      correct: false,
      errorKind: 'tone',
    });
    expect(checkDictation('ni hao', word)).toEqual({ correct: false, errorKind: 'tone' });
    expect(checkDictation('li3 hao3', word)).toEqual({
      correct: false,
      errorKind: 'syllable',
    });
    expect(checkDictation('您好', word)).toEqual({
      correct: false,
      errorKind: 'lexical',
    });
  });

  it('il tono neutro si può scrivere o no', () => {
    const ma = { chinese: '妈妈', pinyin: 'māma' };
    expect(checkDictation('ma1ma', ma).correct).toBe(true);
    expect(checkDictation('ma1ma5', ma).correct).toBe(true);
  });
});
