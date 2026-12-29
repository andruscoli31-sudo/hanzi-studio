// Test della scelta della voce: mandarino e non cantonese, codici lingua diversi, voce preferita, nessuna voce.
import { describe, expect, it } from 'vitest';
import {
  isMandarin,
  mandarinVoices,
  minSpeechMs,
  pickVoice,
  speechChunks,
  speechMethods,
  voicePlatform,
} from './voices';

const v = (name: string, lang: string, localService = true) => ({
  name,
  lang,
  localService,
});

describe('voci cinesi', () => {
  it('riconosce il mandarino nei vari codici ed esclude il cantonese', () => {
    for (const lang of ['zh-CN', 'zh_CN', 'cmn-Hans-CN', 'zh', 'zh-TW', 'zh-CN-#Hans'])
      expect(isMandarin(v('x', lang))).toBe(true);
    for (const lang of ['zh-HK', 'zh_HK', 'yue-HK', 'en-US', 'zhx'])
      expect(isMandarin(v('x', lang))).toBe(false);
    expect(isMandarin(v('Google 粤語（香港）', 'zh'))).toBe(false);
  });

  it('preferisce la Cina continentale, poi le voci del dispositivo', () => {
    const list = [
      v('tw', 'zh-TW'),
      v('rete', 'zh-CN', false),
      v('hk', 'zh-HK'),
      v('locale', 'zh_CN'),
    ];
    expect(mandarinVoices(list).map((x) => x.name)).toEqual(['locale', 'rete', 'tw']);
  });

  it('usa la voce scelta solo se c’è ancora, e null senza voci cinesi', () => {
    const list = [v('a', 'zh-CN'), v('b', 'zh-CN')];
    expect(pickVoice(list, 'b')?.name).toBe('b');
    expect(pickVoice(list, 'sparita')?.name).toBe('a');
    expect(pickVoice([v('en', 'en-US')], 'en')).toBeNull();
  });

  it('riconosce il sistema, iPad compreso', () => {
    expect(voicePlatform('Mozilla/5.0 (Linux; Android 14)')).toBe('android');
    expect(voicePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5)).toBe('ios');
    expect(voicePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X)')).toBe('mac');
  });
});

describe('modi di chiedere la voce', () => {
  const list = [v('A', 'zh_CN'), v('B', 'zh-TW'), v('C', 'zh-HK')];

  it('voce migliore, poi solo la lingua, poi le altre; mai il cantonese', () => {
    expect(speechMethods(list, '')).toEqual([
      { voice: 'A', lang: 'zh-CN' },
      { voice: null, lang: 'zh-CN' },
      { voice: 'B', lang: 'zh-TW' },
    ]);
    expect(speechMethods(list, 'B')[0].voice).toBe('B');
  });

  it('senza elenco prova lo stesso con la lingua', () => {
    expect(speechMethods([], '')).toEqual([{ voice: null, lang: 'zh-CN' }]);
  });

  it('comincia dal modo che ha già funzionato, se la voce c’è ancora', () => {
    const onlyLang = { voice: null, lang: 'zh-CN' };
    expect(speechMethods(list, '', onlyLang)).toHaveLength(3);
    expect(speechMethods(list, '', onlyLang)[0]).toEqual(onlyLang);
    expect(speechMethods(list, '', { voice: 'Z', lang: 'zh-CN' })[0].voice).toBe('A');
  });

  it('dopo la sola lingua prova Taiwan prima di Singapore', () => {
    const many = [v('A', 'zh_CN'), v('S', 'zh_SG_#Hans'), v('T', 'zh_TW_#Hant')];
    expect(speechMethods(many, '').map((m) => m.voice)).toEqual(['A', null, 'T', 'S']);
  });

  it('tempo minimo di lettura: conta i caratteri e la velocità', () => {
    expect(minSpeechMs('你好。', 1)).toBe(240);
    expect(minSpeechMs('你好', 0.5)).toBe(480);
    expect(minSpeechMs('ciao', 1)).toBe(0);
  });

  it('divide un testo lungo in frasi, senza pezzi di sola punteggiatura', () => {
    expect(speechChunks('你好。他说：“走吧！”\n再见')).toEqual([
      '你好。',
      '他说：“走吧！”',
      '再见',
    ]);
    expect(speechChunks('书')).toEqual(['书']);
    expect(speechChunks('……')).toEqual([]);
  });
});
